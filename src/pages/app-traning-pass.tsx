import { ProactiveCoach } from '@/components/coach/coach-card';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, Info, Loader2, Plus, Timer, Trash2, Trophy, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/auth-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useRouter, useSearchParams } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import { estimateKcal, NO_ACTIVITY_BONUS } from '@/lib/activity';
import { advanceTrainingClock, programByKey, sessionMet, suggestWeight, type ProgramExercise, type SessionPayload, type TrainingClock } from '@/lib/training';
import { ExerciseDetail, ExerciseLibrary, useExercises } from '@/components/training/exercise-library';
import type { TrainingSet } from '@/lib/types';
import { exerciseDefaults, type CatalogExercise } from '@/lib/exercises';
import { toLocalDate } from '@/lib/dates';
import { STARTER_KEY } from '@/lib/starter-program';
import { StarterSession } from '@/components/training/starter-session';

interface SetRow {
  reps: string;
  weight: string;
  done: boolean;
}

interface SessionExercise {
  slug: string;
  name: string;
  category: string;
  target: string;
  timed: boolean;
  restSec: number;
  suggestion: number | null;
  previous: string | null;
  sets: SetRow[];
}

type Rest = { endsAt: number; total: number };
type SavedSummary = { id: string; minutes: number; kcal: number | null; records: string[] };
type HistorySession = { completed_as_planned: boolean; training_sets: TrainingSet[] };

interface TrainingDraft {
  id: string;
  startedAt: string;
  exercises: SessionExercise[];
  clock: TrainingClock;
  paused: boolean;
  rest: Rest | null;
  payload?: SessionPayload;
}

function readDraft(key: string): TrainingDraft | null {
  try {
    const draft: TrainingDraft | null = JSON.parse(localStorage.getItem(key) ?? 'null');
    return draft?.id && Array.isArray(draft.exercises) && draft.clock ? draft : null;
  } catch {
    return null;
  }
}

function persistDraft(key: string, draft: TrainingDraft | null) {
  try {
    if (draft) localStorage.setItem(key, JSON.stringify(draft));
    else localStorage.removeItem(key);
  } catch {
    // Training remains available when device storage is unavailable.
  }
}

export default function TrainingSessionPage() {
  const { user } = useAuth();
  const params = useSearchParams();
  const program = programByKey(params.get('program'));
  const dayIndex = Number(params.get('day') ?? 0);
  if (user && params.get('program') === STARTER_KEY) {
    return <StarterSession key={`${user.id}:${dayIndex}`} userId={user.id} day={dayIndex} />;
  }
  const day = program?.days[dayIndex] ?? null;
  const draftKey = `viktio.training.draft.v2:${user?.id}:${day ? `${program?.key}:${dayIndex}` : 'free'}`;
  return user ? <TrainingSession key={draftKey} userId={user.id} draftKey={draftKey} program={day ? program : null} dayIndex={dayIndex} /> : null;
}

function TrainingSession({ userId, draftKey, program, dayIndex }: {
  userId: string;
  draftKey: string;
  program: ReturnType<typeof programByKey>;
  dayIndex: number;
}) {
  const { profile } = useAuth();
  const router = useRouter();
  const day = program?.days[dayIndex];
  const catalog = useExercises();
  const library = catalog.exercises;
  const [history, setHistory] = useState<HistorySession[] | null>(null);
  const [draft, setDraft] = useState(() => {
    const saved = readDraft(draftKey);
    if (!saved) return null;
    // The local checkpoint ends when the view is closed. Time away is excluded.
    return { ...saved, clock: { ...saved.clock, checkpoint: Date.now() } };
  });
  const [now, setNow] = useState(Date.now);
  const [picking, setPicking] = useState(false);
  const [info, setInfo] = useState<CatalogExercise | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [summary, setSummary] = useState<SavedSummary | null>(null);
  const inFlight = useRef(false);

  const bySlug = useMemo(() => Object.fromEntries((library ?? []).map((e) => [e.slug, e])), [library]);

  const buildExercise = (pe: ProgramExercise, ex: CatalogExercise | undefined): SessionExercise => {
    const previous = (history ?? [])
      .map((session) => ({
        completedAsPlanned: session.completed_as_planned,
        sets: session.training_sets.filter((set) => set.completed && set.exercise_slug === pe.slug)
          .sort((a, b) => a.set_number - b.set_number),
      }))
      .filter((session) => session.sets.length > 0);
    const previousSets = previous[0]?.sets ?? [];
    const suggestion = pe.timed ? null : suggestWeight(previous, pe.reps, pe.sets);
    return {
      slug: pe.slug,
      name: ex?.name ?? pe.slug,
      category: ex?.category ?? 'strength',
      target: pe.reps,
      timed: !!pe.timed,
      restSec: pe.restSec,
      suggestion,
      previous: previousSets.length
        ? previousSets.map((set) => {
          const count = set.reps ?? set.duration_sec;
          return set.weight_kg ? `${set.weight_kg}×${count ?? '–'}` : String(count ?? '–');
        }).join(', ')
        : null,
      sets: Array.from({ length: pe.sets }, () => ({ reps: '', weight: suggestion ? String(suggestion) : '', done: false })),
    };
  };

  useEffect(() => {
    let cancelled = false;
    supabase.from('training_sessions')
      .select('completed_as_planned, training_sets(*)')
      .eq('user_id', userId)
      .not('finished_at', 'is', null)
      .order('finished_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(30)
      .then(({ data }) => { if (!cancelled) setHistory((data as HistorySession[]) ?? []); });
    return () => { cancelled = true; };
  }, [userId]);

  useEffect(() => {
    if (draft || !history || !library) return;
    const start = Date.now();
    setDraft({
      id: crypto.randomUUID(),
      startedAt: new Date(start).toISOString(),
      exercises: day ? day.exercises.map((pe) => buildExercise(pe, bySlug[pe.slug])) : [],
      clock: { activeMs: 0, pausedMs: 0, checkpoint: start },
      paused: false,
      rest: null,
    });
  }, [draft, history, library, day, bySlug]);

  useEffect(() => {
    if (draft && !summary) persistDraft(draftKey, draft);
  }, [draft, draftKey, summary]);

  const ticking = !!draft && !draft.payload && !summary;
  useEffect(() => {
    if (!ticking) return;
    let visible = !document.hidden;
    const tick = () => {
      const currentTime = Date.now();
      const wasVisible = visible;
      setNow(currentTime);
      setDraft((current) => current && !current.payload ? checkpointDraft(current, currentTime, wasVisible) : current);
    };
    const onVisibilityChange = () => {
      tick();
      visible = !document.hidden;
    };
    const id = window.setInterval(() => { if (visible) tick(); }, 1000);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [ticking]);

  const setExercises = (update: (list: SessionExercise[]) => SessionExercise[]) => {
    setDraft((current) => current && !current.payload ? { ...current, exercises: update(current.exercises) } : current);
  };

  const updateSet = (ei: number, si: number, patch: Partial<SetRow>) => {
    setExercises((list) =>
      list.map((e, i) => (i !== ei ? e : { ...e, sets: e.sets.map((s, j) => (j === si ? { ...s, ...patch } : s)) })),
    );
  };

  const changeRest = (rest: Rest | null) => {
    const at = Date.now();
    setNow(at);
    setDraft((current) => current && !current.payload ? { ...checkpointDraft(current, at, !document.hidden), rest } : current);
  };

  const toggleDone = (ei: number, si: number) => {
    if (!draft || draft.payload) return;
    const ex = draft.exercises[ei];
    const set = ex.sets[si];
    if (!set.done && !validSet(set)) {
      toast.error(ex.timed ? 'Ange antal sekunder för setet.' : 'Ange reps och eventuell vikt för setet.');
      return;
    }
    updateSet(ei, si, { done: !set.done });
    if (!set.done) changeRest({ endsAt: Date.now() + ex.restSec * 1000, total: ex.restSec });
  };

  const addExercise = (ex: CatalogExercise) => {
    setPicking(false);
    const pe: ProgramExercise = { slug: ex.slug, ...exerciseDefaults(ex.category), restSec: 75 };
    setExercises((list) => [...(list ?? []), buildExercise(pe, ex)]);
  };

  const discard = () => {
    persistDraft(draftKey, null);
    router.replace('/app/traning');
  };

  const finish = async () => {
    if (!draft || inFlight.current) return;
    const done = draft.exercises.flatMap((exercise) => exercise.sets.filter((set) => set.done));
    if (done.length === 0 || !done.every(validSet)) {
      toast.error('Bocka av minst ett set med giltiga värden.');
      return;
    }
    inFlight.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      const at = Date.now();
      const checkpoint = checkpointDraft(draft, at, !document.hidden);
      const minutes = Math.max(1, Math.round(checkpoint.clock.activeMs / 60000));
      const met = sessionMet(draft.exercises.filter((e) => e.sets.some((s) => s.done)).map((e) => e.category));
      const kcal = estimateKcal(met, (profile?.id === userId ? profile.current_weight_kg : null) ?? 75, Math.min(minutes, 120));
      const payload: SessionPayload = draft.payload ?? {
        id: draft.id,
        name: day && program ? `${program.name}: ${day.name}` : 'Eget pass',
        program_key: program?.key ?? null,
        program_day: day ? dayIndex : null,
        next_program_day: program ? (dayIndex + 1) % program.days.length : null,
        started_at: draft.startedAt,
        finished_at: new Date(at).toISOString(),
        logged_at: toLocalDate(new Date(at)),
        active_seconds: Math.floor(checkpoint.clock.activeMs / 1000),
        paused_seconds: Math.floor(checkpoint.clock.pausedMs / 1000),
        estimated_kcal: kcal,
        bonus_points: NO_ACTIVITY_BONUS,
        completed_as_planned: draft.exercises.every((exercise) => exercise.sets.every((set) => set.done)),
        sets: draft.exercises.flatMap((e) => e.sets.flatMap((s, i) => s.done ? [{
          exercise_slug: e.slug,
          exercise_name: e.name,
          set_number: i + 1,
          reps: e.timed ? null : Number(s.reps),
          duration_sec: e.timed ? Number(s.reps) : null,
          weight_kg: s.weight.trim() ? Number(s.weight.replace(',', '.')) : null,
        }] : [])),
      };
      const pending = { ...checkpoint, payload };
      setDraft(pending);
      persistDraft(draftKey, pending);

      const { data, error } = await supabase.rpc('save_training_session', { p_session: { ...payload, bonus_points: NO_ACTIVITY_BONUS } });
      if (error || data?.id !== payload.id) throw error ?? new Error('Session confirmation missing');
      persistDraft(draftKey, null);
      setSummary(data as SavedSummary);
    } catch {
      setSaveError(true);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  if (summary) {
    return (
      <div className="mx-auto max-w-xl px-4 pb-8 pt-16 text-center">
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-surface shadow-card">
          <Check className="size-5 text-brand" aria-hidden />
        </div>
        <h1 className="text-2xl font-bold mb-1">Passet är sparat.</h1>
        <div className="mt-4 grid grid-cols-2 gap-3 mb-6">
          <Stat label="Tid" value={`${summary.minutes} min`} />
          <Stat label="Uppskattad energi" value={summary.kcal == null ? '–' : `cirka ${summary.kcal} kcal`} />
        </div>
        {summary.records.length > 0 && (
          <div className="mb-6 rounded-3xl bg-card p-4 text-left text-card-foreground shadow-card">
            <p className="mb-1 flex items-center gap-2 font-semibold"><Trophy className="size-4 text-muted-foreground" aria-hidden />Nya personliga rekord</p>
            <p className="text-sm text-muted-foreground">{summary.records.join(', ')}</p>
          </div>
        )}
        {draft?.payload && (
          <ProactiveCoach date={draft.payload.logged_at} occurrence={summary.id}
            event={{ kind: 'training', completed: draft.payload.completed_as_planned, setsSaved: draft.payload.sets.length > 0 }} />
        )}
        <Button className="w-full h-12 rounded-xl" onClick={() => router.replace('/app/traning')}>Klar</Button>
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const { exercises, rest, paused } = draft;
  const pending = !!draft.payload;
  const doneSets = exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
  const totalSets = exercises.reduce((n, e) => n + e.sets.length, 0);
  const returnToPreviousPage = () => {
    persistDraft(draftKey, draft.payload ? draft : checkpointDraft(draft, Date.now(), !document.hidden));
    router.back();
  };
  const restLeft = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;

  return (
    <div className="mx-auto max-w-xl px-4 pb-56 pt-8">
      <div className="flex items-center justify-between mb-4">
        <button onClick={returnToPreviousPage} disabled={saving} className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-muted" aria-label="Tillbaka">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="text-center">
          <h1 className="text-xl font-semibold tracking-tight">{day?.name ?? 'Eget pass'}</h1>
          {program && <p className="text-xs text-muted-foreground">{program.name}</p>}
        </div>
        <button onClick={discard} disabled={saving} className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-muted" aria-label="Avbryt pass">
          <Trash2 className="h-5 w-5" />
        </button>
      </div>

      <div className="mb-6 h-1 overflow-hidden rounded-full bg-muted text-brand">
        <div className="h-full bg-current transition-all" style={{ width: `${totalSets ? (doneSets / totalSets) * 100 : 0}%` }} />
      </div>

      <fieldset disabled={pending} className="space-y-4">
        {exercises.map((e, ei) => (
          <div key={`${e.slug}-${ei}`} className="rounded-3xl bg-card text-card-foreground shadow-card p-4">
            <div className="flex items-start justify-between mb-1">
              <div>
                <p className="font-semibold">{e.name}</p>
                <p className="text-xs text-muted-foreground">
                  {e.sets.length} × {e.target} {e.timed ? 'sek' : 'reps'} · vila {e.restSec} s
                </p>
              </div>
              {bySlug[e.slug] && (
                <button onClick={() => setInfo(bySlug[e.slug])} className="grid size-11 shrink-0 place-items-center rounded-lg text-brand hover:bg-muted" aria-label={`Instruktioner för ${e.name}`}>
                  <Info className="h-4 w-4" />
                </button>
              )}
            </div>
            {(e.previous || e.suggestion) && (
              <p className="text-xs text-muted-foreground mb-2">
                {e.previous && <>Förra gången: {e.previous}</>}
                {e.suggestion && <> · Förslag: {e.suggestion} kg</>}
              </p>
            )}
            <div className="space-y-2 mt-2">
              <div className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem] gap-2 text-[11px] text-muted-foreground px-1">
                <span>Set</span>
                {!e.timed && <span>kg</span>}
                <span className={e.timed ? 'col-span-2' : ''}>{e.timed ? 'Sekunder' : 'Reps'}</span>
                <span />
              </div>
              {e.sets.map((s, si) => (
                <div key={si} className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem] items-center gap-2">
                  <span className="text-sm font-medium text-center">{si + 1}</span>
                  {!e.timed && (
                    <Input
                      aria-label={`Vikt i kg för ${e.name}, set ${si + 1}`}
                      inputMode="decimal"
                      disabled={s.done}
                      value={s.weight}
                      placeholder="–"
                      onChange={(ev) => updateSet(ei, si, { weight: ev.target.value })}
                      className="rounded-xl text-center tabular-nums"
                    />
                  )}
                  <Input
                    aria-label={`${e.timed ? 'Sekunder' : 'Repetitioner'} för ${e.name}, set ${si + 1}`}
                    inputMode="numeric"
                    disabled={s.done}
                    value={s.reps}
                    placeholder={e.target}
                    onChange={(ev) => updateSet(ei, si, { reps: ev.target.value })}
                    className={cn('rounded-xl text-center tabular-nums', e.timed && 'col-span-2')}
                  />
                  <button
                    onClick={() => toggleDone(ei, si)}
                    className={cn('grid size-11 place-items-center rounded-xl border', s.done ? 'border-current bg-brand-soft text-foreground' : 'border-border text-muted-foreground')}
                    aria-pressed={s.done}
                    aria-label={`Markera set ${si + 1} klart för ${e.name}`}
                  >
                    <Check className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <button
                onClick={() => setExercises((list) => list.map((x, i) => (i === ei ? { ...x, sets: [...x.sets, { reps: '', weight: x.sets[x.sets.length - 1]?.weight ?? '', done: false }] } : x)))}
                className="text-xs text-muted-foreground font-medium mt-1"
              >
                + Lägg till set
              </button>
            </div>
          </div>
        ))}
      </fieldset>

      <button disabled={pending} onClick={() => setPicking(true)} className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-border p-3 text-sm text-muted-foreground">
        <Plus className="h-4 w-4" /> Lägg till övning
      </button>

      <div className="fixed bottom-20 left-1/2 -translate-x-1/2 w-full max-w-md px-4 z-40 space-y-2">
        {!pending && rest && restLeft > 0 && (
          <div className="flex items-center gap-2 rounded-3xl bg-surface p-3 text-foreground shadow-card">
            <Timer className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold tabular-nums">Vila {Math.floor(restLeft / 60)}:{String(restLeft % 60).padStart(2, '0')}</p>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted text-brand">
                <div className="h-full bg-current" style={{ width: `${(restLeft / rest.total) * 100}%` }} />
              </div>
            </div>
            <button onClick={() => changeRest({ ...rest, endsAt: rest.endsAt + 15000, total: rest.total + 15 })} className="min-h-11 rounded-xl px-2 text-sm font-medium hover:bg-muted">+15 s</button>
            <button onClick={() => changeRest(null)} className="min-h-11 rounded-xl px-2 text-sm font-medium hover:bg-muted">Hoppa över vilan</button>
          </div>
        )}
        {!pending && (
          <Button variant="outline" type="button" className="w-full" onClick={() => {
            const at = Date.now();
            setDraft((current) => current ? { ...checkpointDraft(current, at, !document.hidden), paused: !current.paused } : current);
          }}>
            {paused ? 'Återuppta pass' : 'Pausa pass'}
          </Button>
        )}
        {saveError && <p role="alert" className="rounded-xl bg-card p-3 text-sm text-destructive">Passet kunde inte sparas. Försök igen.</p>}
        <Button onClick={finish} disabled={saving || doneSets === 0} className="w-full h-12 rounded-xl text-base font-semibold shadow-lg">
          {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : pending ? 'Försök igen' : `Avsluta pass (${doneSets}/${totalSets} set)`}
        </Button>
      </div>

      {picking && (
        <div className="fixed inset-0 z-[70] bg-background/80 backdrop-blur-sm flex items-end justify-center" onClick={() => setPicking(false)}>
          <div className="w-full max-w-md bg-background rounded-t-3xl p-5 pb-10 max-h-[85vh] overflow-y-auto" onClick={(ev) => ev.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold">Lägg till övning</h2>
              <button onClick={() => setPicking(false)} aria-label="Stäng" className="grid size-11 place-items-center rounded-xl hover:bg-muted"><X className="h-5 w-5" /></button>
            </div>
            <ExerciseLibrary catalog={catalog} onPick={addExercise} />
          </div>
        </div>
      )}
      {info && <ExerciseDetail exercise={info} exercises={library ?? []} onClose={() => setInfo(null)} />}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl bg-card text-card-foreground shadow-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-light tabular-nums tracking-tight">{value}</p>
    </div>
  );
}

function checkpointDraft(draft: TrainingDraft, at: number, visible: boolean): TrainingDraft {
  return {
    ...draft,
    clock: visible
      ? advanceTrainingClock(draft.clock, at, draft.paused, draft.rest?.endsAt)
      : { ...draft.clock, checkpoint: at },
    rest: draft.rest && draft.rest.endsAt > at ? draft.rest : null,
  };
}

function validSet(set: SetRow) {
  const count = Number(set.reps);
  const weight = Number(set.weight.replace(',', '.'));
  return Number.isInteger(count) && count > 0 && count <= 2147483647 && Number.isFinite(weight) && weight >= 0;
}
