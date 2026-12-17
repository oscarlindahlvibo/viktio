import { ProactiveCoach } from '@/components/coach/coach-card';
import { useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/components/providers/auth-provider';
import { estimateKcal, NO_ACTIVITY_BONUS } from '@/lib/activity';
import { toLocalDate } from '@/lib/dates';
import { useRouter } from '@/lib/navigation';
import { starterWalkMinutes, starterWeek, STARTER_KEY, STARTER_STRENGTH } from '@/lib/starter-program';
import { supabase } from '@/lib/supabase/client';
import type { SessionPayload } from '@/lib/training';
import { useActiveProgram } from './program-tab';
import { ExerciseDetail, useExercises } from './exercise-library';
import type { CatalogExercise } from '@/lib/exercises';

type Receipt = { id: string; minutes: number; kcal: number | null };
const SEATED = 'Sittande rörelse';

export function StarterSession({ userId, day }: { userId: string; day: number }) {
  const { profile } = useAuth();
  const router = useRouter();
  const { starter, loading, failed } = useActiveProgram();
  const { exercises } = useExercises();
  const [info, setInfo] = useState<CatalogExercise | null>(null);
  const today = toLocalDate();
  const state = starter ? starterWeek(starter, today) : null;
  const draftKey = `viktio.training.starter:${userId}:${day}`;
  const [pending, setPending] = useState<SessionPayload | null>(() => {
    try { return JSON.parse(localStorage.getItem(draftKey) ?? 'null'); }
    catch { return null; }
  });
  const [easyChoice, setEasy] = useState(false);
  const [seated, setSeated] = useState(false);
  const [pain, setPain] = useState(false);
  const [minutes, setMinutes] = useState('');
  const [reps, setReps] = useState<Record<string, string>>({});
  const [receipt, setReceipt] = useState<Receipt>();
  const [saving, setSaving] = useState(false);
  const [failedSave, setFailedSave] = useState(false);
  const inFlight = useRef(false);

  const leave = () => router.replace('/app/traning');
  const easier = easyChoice || !!state?.expired;
  const walk = state?.day === 'walk';
  const name = walk ? seated ? SEATED : 'Promenad' : 'Enkel styrka';
  const activeMinutes = Number(minutes);
  const strengthSets = STARTER_STRENGTH.flatMap(({ slug, name: exerciseName }) => [1, 2].flatMap((set) => {
    const value = Number(reps[`${slug}:${set}`]);
    return Number.isInteger(value) && value >= 1 && value <= 100
      ? [{ exercise_slug: slug, exercise_name: exerciseName, set_number: set, reps: value, duration_sec: null, weight_kg: null }]
      : [];
  }));
  const durationValid = Number.isFinite(activeMinutes) && activeMinutes >= 0.5 && activeMinutes <= 120;
  const canSave = durationValid && (walk || strengthSets.length > 0);

  const save = async () => {
    if (inFlight.current) return;
    let payload = pending;
    if (!payload) {
      if (!starter || starter.next_day !== day || !state?.canStart || !canSave) return;
      const at = Date.now();
      const elapsedSeconds = Math.round(activeMinutes * 60);
      const walkingSet = {
        exercise_slug: seated ? 'sittande-rorelse' : 'promenad',
        exercise_name: name, set_number: 1, duration_sec: elapsedSeconds, reps: null, weight_kg: null,
      };
      payload = {
        id: crypto.randomUUID(),
        name: `Kom igång · ${name}`,
        program_key: STARTER_KEY,
        program_day: day,
        next_program_day: pain ? day : day + 1,
        started_at: new Date(Math.min(at, Math.max(at - elapsedSeconds * 1000, Date.parse(starter.started_at)))).toISOString(),
        finished_at: new Date(at).toISOString(),
        logged_at: toLocalDate(new Date(at)),
        active_seconds: elapsedSeconds,
        paused_seconds: 0,
        estimated_kcal: estimateKcal(walk && !seated ? 3.5 : 2.5, (profile?.id === userId ? profile.current_weight_kg : null) ?? 75, activeMinutes, 'low'),
        bonus_points: NO_ACTIVITY_BONUS,
        completed_as_planned: !pain,
        sets: walk ? [walkingSet] : strengthSets,
      };
    }

    inFlight.current = true;
    setSaving(true);
    setFailedSave(false);
    setPending(payload);
    try {
      try { localStorage.setItem(draftKey, JSON.stringify(payload)); } catch {}
      const { data, error } = await supabase.rpc('save_training_session', { p_session: payload });
      if (error || data?.id !== payload.id) throw error ?? new Error('Session confirmation missing');
      try { localStorage.removeItem(draftKey); } catch {}
      setReceipt(data as Receipt);
    } catch {
      setFailedSave(true);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  if (receipt) return (
    <main className="px-4 py-8 space-y-4">
      <h1 className="text-xl font-bold">Passet är sparat.</h1>
      <p>{receipt.minutes} min{receipt.kcal == null ? '' : ` · cirka ${receipt.kcal} kcal`}</p>
      {pending && <ProactiveCoach date={pending.logged_at} occurrence={pending.id}
        event={{ kind: 'training', completed: pending.completed_as_planned, setsSaved: pending.sets.length > 0 }} />}
      <Button className="min-h-11" onClick={leave}>Klar</Button>
    </main>
  );

  if (pending) return (
    <main className="px-4 py-8 space-y-4">
      <h1 className="text-xl font-bold">Spara tillfället</h1>
      {failedSave && <p role="status">Passet kunde inte bekräftas. Du kan försöka igen.</p>}
      <Button className="min-h-11 mr-2" onClick={save} disabled={saving}>{saving ? 'Sparar passet' : 'Försök spara igen'}</Button>
      <Button variant="outline" className="min-h-11 mr-2" onClick={leave} disabled={saving}>Avsluta</Button>
      <Button variant="outline" className="min-h-11" disabled>Byt till enklare variant</Button>
    </main>
  );

  if (loading) return <p className="p-4">Hämtar tillfället</p>;
  if (failed || !state?.canStart || starter?.next_day !== day) return (
    <main className="px-4 py-8 space-y-4">
      <p>{failed ? 'Tillfället kunde inte hämtas.' : 'Öppna din aktuella plan för att välja nästa tillfälle.'}</p>
      <Button variant="outline" className="min-h-11" onClick={leave}>Till träningen</Button>
    </main>
  );

  const walkRange = starterWalkMinutes(state, easier);
  const infoButton = (slug: string) => {
    const exercise = exercises?.find((item) => item.slug === slug);
    return exercise && (
      <button type="button" className="grid size-11 shrink-0 place-items-center rounded-lg text-brand hover:bg-muted"
        aria-label={`Instruktioner för ${exercise.name}`} onClick={() => setInfo(exercise)}>
        <Info className="size-4" aria-hidden />
      </button>
    );
  };
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 pb-24 pt-8">
      <p className="text-sm text-muted-foreground">Kom igång · vecka {state.week + 1}</p>
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
        {walk && !seated && !pain && infoButton('promenad')}
      </div>
      <div className="sticky top-0 z-10 flex flex-wrap gap-2 bg-background py-2">
        <Button variant="outline" className="min-h-11" onClick={leave}>Avsluta</Button>
        <Button variant="outline" className="min-h-11" aria-pressed={easier} onClick={() => setEasy(true)}>
          Byt till enklare variant
        </Button>
        {!pain && <Button variant="outline" className="min-h-11" onClick={() => setPain(true)}>Det gör ont</Button>}
      </div>
      {pain ? (
        <div className="space-y-3">
          <p role="status">Avbryt övningen om den gör ont. Du kan spara det du redan gjort och avsluta här.</p>
          {easyChoice && <p className="text-sm text-muted-foreground">
            Nästa gång kan du {walk ? 'prova två till tre minuter eller välja sittande rörelse' : 'välja en övning i en enklare variant'}.
          </p>}
          {canSave && <Button variant="outline" className="min-h-11" onClick={save}>Spara det du gjort</Button>}
        </div>
      ) : (
        <>
          {walk ? (
            <div className="space-y-2">
              <p>{!easier && state.week === 0
                ? 'Vill du börja med fem minuter? Välj ett tempo som känns lugnt.'
                : `Prova ${walkRange[0] === walkRange[1] ? walkRange[0] : walkRange.join('–')} minuter i en takt som känns lugn.`}</p>
              <Button variant="outline" className="min-h-11" onClick={() => setSeated(!seated)}>
                {seated ? 'Välj promenad' : 'Välj sittande rörelse'}
              </Button>
              {seated && <p className="text-sm text-muted-foreground">Sitt stadigt och rör armar eller ben i den takt och omfattning som känns bekväm.</p>}
            </div>
          ) : (
            <div className="space-y-3">
              <p>Prova ett set av en övning som känns bekväm. Därifrån kan du välja om du vill fortsätta.</p>
              <p className="text-sm text-muted-foreground">Prova omkring 5–8 bekväma repetitioner per övning.</p>
              {STARTER_STRENGTH.map(({ name: exerciseName, slug, easy }) => (
                <fieldset key={slug} className="min-w-0 space-y-2 rounded-3xl bg-card p-4 text-card-foreground shadow-card">
                  <legend className="px-1 text-sm font-medium">{exerciseName}</legend>
                  <div className="flex justify-end">{infoButton(slug)}</div>
                  {easier && <p className="text-sm text-muted-foreground">{easy}</p>}
                  {(easier || state.strengthSets === 1 ? [1] : [1, 2]).map((set) => (
                    <label className="block text-sm" key={set}>{set === 1 ? 'Repetitioner' : 'Repetitioner i ett frivilligt extra set'}
                      <Input type="number" min={1} max={100} value={reps[`${slug}:${set}`] ?? ''}
                        onChange={(event) => setReps({ ...reps, [`${slug}:${set}`]: event.target.value })} />
                    </label>
                  ))}
                </fieldset>
              ))}
            </div>
          )}
          <label className="block text-sm font-medium">Minuter i rörelse
            <Input type="number" inputMode="decimal" min={0.5} max={120} step={0.5} value={minutes} onChange={(event) => setMinutes(event.target.value)} />
          </label>
          <Button className="min-h-11" disabled={!canSave} onClick={save}>Spara och avsluta</Button>
        </>
      )}
      {info && <ExerciseDetail exercise={info} exercises={exercises ?? []} onClose={() => setInfo(null)} />}
    </main>
  );
}
