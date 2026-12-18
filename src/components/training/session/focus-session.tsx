import { useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, ChevronLeft, ChevronRight, Clock3, Dumbbell, List, Loader2, Minus, Plus, SlidersHorizontal, Timer, Trophy } from 'lucide-react';
import { ProactiveCoach } from '@/components/coach/coach-card';
import { ExerciseDetail, ExerciseLibrary, useExercises } from '@/components/training/exercise-library';
import { ExerciseMedia } from '@/components/training/exercise-media';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { estimateKcal, NO_ACTIVITY_BONUS } from '@/lib/activity';
import { toLocalDate } from '@/lib/dates';
import { exerciseDefaults, type CatalogExercise } from '@/lib/exercises';
import { useRouter } from '@/lib/navigation';
import { supabase } from '@/lib/supabase/client';
import { sessionMet, type SessionPayload } from '@/lib/training';
import { readVoiceSettings, stopSpeaking, writeVoiceSettings, type VoiceSettings } from '@/lib/voice';
import { clockText, repTempo, saveCounterSettings, type CounterSettings } from '@/lib/workout/coach';
import { persistWorkout } from '@/lib/workout/draft';
import { createWorkout, currentSet, newSet, timingLog, type SessionExercise, type Workout, type WorkoutAction } from '@/lib/workout/session';
import { useWorkoutWakeLock } from './device';
import { SessionOverview } from './overview';
import { SessionSettings } from './settings';
import { useWorkout } from './use-workout';

type Receipt = { id: string; kcal: number | null; records?: string[] };
type Catalog = ReturnType<typeof useExercises>;
type Panel = 'overview' | 'settings' | 'library' | 'leave' | 'finish';

type WithoutTime<Action> = Action extends WorkoutAction ? Omit<Action, 'at'> : never;

interface FocusSessionProps {
  draftKey: string;
  initial: Workout | null;
  exercises: SessionExercise[];
  catalog: Catalog;
  name: string;
  title: string;
  programKey: string | null;
  programDay: number | null;
  nextProgramDay: number | null;
  weightKg: number;
  starter?: boolean;
  onPickExercise?: (exercise: CatalogExercise) => SessionExercise;
}

function buildPayload(workout: Workout, props: FocusSessionProps): SessionPayload {
  const started = new Date(workout.startedAt!);
  const finished = new Date(workout.finishedAt!);
  const loggedExercises = workout.exercises.filter((exercise) => exercise.sets.some((set) => set.status === 'done'));
  const met = props.starter ? 2.5 : sessionMet(loggedExercises.map((exercise) => exercise.category));
  const minutes = Math.min(120, Math.max(1, Math.round(workout.activeMs / 60000)));
  return {
    id: workout.id, name: props.name, program_key: props.programKey, program_day: props.programDay,
    next_program_day: workout.stoppedForPain ? props.programDay : props.nextProgramDay,
    started_at: started.toISOString(), finished_at: finished.toISOString(), logged_at: toLocalDate(finished),
    active_seconds: Math.floor(workout.activeMs / 1000),
    paused_seconds: Math.floor((workout.pausedMs + workout.restMs) / 1000),
    estimated_kcal: estimateKcal(met, props.weightKg, minutes, props.starter ? 'low' : undefined),
    bonus_points: NO_ACTIVITY_BONUS,
    completed_as_planned: !workout.stoppedForPain && workout.exercises.every((exercise) => exercise.sets.every((set) => set.status === 'done')),
    timing_log: timingLog(workout),
    sets: loggedExercises.flatMap((exercise) => exercise.sets.flatMap((set, index) => set.status === 'done' ? [{
      exercise_slug: exercise.slug, exercise_name: exercise.name, set_number: index + 1,
      reps: exercise.timed ? null : set.count, duration_sec: exercise.timed ? set.count : null, weight_kg: set.weight,
    }] : [])),
  };
}

function Stepper({ label, value, step, minimum, onChange }: {
  label: string;
  value: number;
  step: number;
  minimum: number;
  onChange: (value: number) => void;
}) {
  const [entry, setEntry] = useState<string | null>(null);
  const commit = () => {
    if (entry?.trim()) {
      const parsed = Number(entry.replace(',', '.'));
      if (Number.isFinite(parsed)) onChange(Math.max(minimum, parsed));
    } else if (entry === '' && minimum === 0) onChange(0);
    setEntry(null);
  };
  return (
    <div role="group" aria-label={label} className="min-w-0 rounded-2xl bg-surface px-2 py-2 shadow-card">
      <p className="text-center text-xs font-medium text-muted-foreground">{label}</p>
      <div className="flex items-center justify-between gap-1">
        <Button type="button" variant="ghost" size="icon" className="size-12 shrink-0 rounded-xl"
          disabled={value <= minimum} aria-label={`Minska ${label.toLocaleLowerCase('sv-SE')}`}
          onClick={() => onChange(Math.max(minimum, value - step))}><Minus className="size-5" aria-hidden /></Button>
        <input aria-label={label} inputMode={step < 1 ? 'decimal' : 'numeric'}
          className="h-12 w-full min-w-0 rounded-lg bg-transparent text-center text-lg font-semibold tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
          value={entry ?? value.toLocaleString('sv-SE', { useGrouping: false })}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setEntry(event.target.value)} onBlur={commit}
          onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
        <Button type="button" variant="ghost" size="icon" className="size-12 shrink-0 rounded-xl"
          aria-label={`Öka ${label.toLocaleLowerCase('sv-SE')}`}
          onClick={() => onChange(value + step)}><Plus className="size-5" aria-hidden /></Button>
      </div>
    </div>
  );
}

function Summary({ state, receipt, saving, error, onSave, onLeave }: {
  state: Workout; receipt: Receipt | null; saving: boolean; error: boolean; onSave: () => void; onLeave: () => void;
}) {
  const times = state.payload?.timing_log ?? timingLog(state);
  const legacy = !!state.payload && !state.payload.timing_log;
  const stats = [
    { label: 'Total tid', value: times.total_ms },
    { label: 'Aktiv tid', value: times.active_ms },
    { label: 'Vilotid', value: legacy ? null : times.rest_ms },
  ];
  const sets = state.payload?.sets.length ?? state.exercises.reduce((total, exercise) =>
    total + exercise.sets.filter((set) => set.status === 'done').length, 0);
  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center gap-6 px-4 py-8">
      <div className="space-y-3 text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-full bg-brand-soft text-brand">
          {receipt ? <Check aria-hidden /> : <Clock3 aria-hidden />}
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">{receipt ? 'Passet är sparat' : state.stoppedForPain ? 'Passet är avbrutet' : 'Passet är klart'}</h1>
        {state.stoppedForPain && !receipt && (
          <p role="status" className="text-sm text-muted-foreground">Avbryt övningen om den gör ont. Du kan spara de set du redan har gjort.</p>
        )}
        <p className="text-sm text-muted-foreground">{sets} {sets === 1 ? 'klart set' : 'klara set'}</p>
      </div>
      <dl className="grid grid-cols-3 gap-2 rounded-3xl bg-surface p-3 text-center shadow-card">
        {stats.map((stat) => (
          <div className="space-y-1 px-1 py-2" key={stat.label}>
            <dt className="text-xs font-medium text-muted-foreground">{stat.label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{stat.value === null ? '–' : clockText(stat.value)}</dd>
          </div>
        ))}
      </dl>
      {receipt?.kcal != null && <p className="text-center text-sm text-muted-foreground">Uppskattad energi · cirka {receipt.kcal} kcal</p>}
      {!!receipt?.records?.length && (
        <div className="rounded-2xl bg-card p-4 shadow-card">
          <p className="flex items-center gap-2 font-semibold"><Trophy className="size-4 text-brand" aria-hidden />Nya personliga rekord</p>
          <p className="mt-1 text-sm text-muted-foreground">{receipt.records.join(', ')}</p>
        </div>
      )}
      {receipt && state.payload && <ProactiveCoach date={state.payload.logged_at} occurrence={receipt.id}
        event={{ kind: 'training', completed: state.payload.completed_as_planned, setsSaved: sets > 0 }} />}
      {error && <p role="alert" className="text-sm">Passet kunde inte bekräftas. Ditt utkast finns kvar och du kan försöka igen.</p>}
      {!receipt && sets > 0 && <Button className="h-14 w-full rounded-2xl" disabled={saving} onClick={onSave}>
        {saving ? 'Sparar passet' : error ? 'Försök spara igen' : 'Spara passet'}
      </Button>}
      <Button className="h-12 w-full rounded-2xl" variant={receipt ? 'default' : 'outline'} disabled={saving} onClick={onLeave}>
        {receipt ? 'Klar' : 'Till träningen'}
      </Button>
    </div>
  );
}

export function FocusSession(props: FocusSessionProps) {
  const { catalog, draftKey, starter } = props;
  const router = useRouter();
  const [initial] = useState(() => props.initial ?? createWorkout(crypto.randomUUID(), props.exercises, Date.now()));
  const { workout, dispatch, save, counter } = useWorkout(draftKey, initial);
  const state = workout ?? initial;
  const [voice, setVoice] = useState(readVoiceSettings);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [info, setInfo] = useState<CatalogExercise | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const inFlight = useRef(false);

  const started = state.startedAt !== null;
  useWorkoutWakeLock(started && state.phase !== 'finished');
  const act = (action: WithoutTime<WorkoutAction>) =>
    dispatch({ ...action, at: Date.now() });

  const setVoiceSettings = (patch: Partial<VoiceSettings>) => {
    setVoice(writeVoiceSettings(patch));
    if (patch.enabled === false || patch.volume === 0) void stopSpeaking();
  };
  const setCounterSettings = (patch: Partial<CounterSettings>) => {
    counter.current = { ...counter.current, ...patch };
    saveCounterSettings(counter.current);
    // Refresh settings controls while the workout itself may be idle.
    setCounterView(counter.current);
  };
  const [counterView, setCounterView] = useState(counter.current);
  // The chosen rest follows the workout, also when it was saved as a draft before the choice existed.
  useEffect(() => {
    if (state.phase !== 'finished' && (state.restSec ?? null) !== counterView.restSec) act({ type: 'set-rest', seconds: counterView.restSec });
  }, [counterView.restSec, state.phase, state.restSec]); // eslint-disable-line react-hooks/exhaustive-deps
  const leave = () => {
    if (state.stoppedForPain && !state.exercises.some((exercise) => exercise.sets.some((set) => set.status === 'done'))) save(null);
    router.replace('/app/traning');
  };

  const submit = async () => {
    if (inFlight.current) return;
    const payload = state.payload ?? buildPayload(state, props);
    if (!payload.sets.length) return;
    inFlight.current = true;
    setSaving(true);
    setError(false);
    act({ type: 'queue-save', payload });
    try {
      const { data, error: failure } = await supabase.rpc('save_training_session', { p_session: payload });
      if (failure || data?.id !== payload.id) throw failure ?? new Error('Session confirmation missing');
      persistWorkout(draftKey, null);
      setReceipt(data as Receipt);
    } catch {
      setError(true);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  const bySlug = useMemo(() => Object.fromEntries((catalog.exercises ?? []).map((exercise) => [exercise.slug, exercise])), [catalog.exercises]);
  const { position, rest } = state;
  const exercise = state.exercises[position.exercise];
  const media = exercise && bySlug[exercise.slug];
  const row = currentSet(state);
  const total = state.exercises.reduce((sum, item) => sum + item.sets.length, 0);
  const done = state.exercises.reduce((sum, item) => sum + item.sets.filter((set) => set.status === 'done').length, 0);
  const openSets = state.exercises.some((item) => item.sets.some((set) => set.status === 'pending'));
  const canNavigate = !state.paused && (state.phase === 'ready' || state.phase === 'setup');
  const move = (offset: number) => {
    const index = position.exercise + offset;
    const destination = state.exercises[index];
    if (!destination) return;
    const next = destination.sets.findIndex((set) => set.status === 'pending');
    act({ type: 'select', position: { exercise: index, set: Math.max(0, next) } });
  };
  const counting = !!state.run && !!row;
  const interval = state.run?.intervalMs ?? 1000;
  const downMs = state.run?.downMs;
  const elapsed = state.activeMs + state.restMs + state.pausedMs;
  const allowChanges = !starter;
  const finish = (pain = false) => {
    setPanel(null);
    act({ type: 'finish', pain });
  };
  return (
    <Dialog.Root open>
      <Dialog.Portal>
        <Dialog.Content className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-background text-foreground"
          aria-describedby={undefined} onEscapeKeyDown={(event) => event.preventDefault()} onInteractOutside={(event) => event.preventDefault()}>
          <Dialog.Title className="sr-only">{props.title}</Dialog.Title>
          {state.phase === 'finished' ? (
            <Summary state={state} receipt={receipt} saving={saving} error={error} onSave={submit} onLeave={leave} />
          ) : (
            <div className="mx-auto flex min-h-full w-full max-w-lg flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))]">
              <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border">
                <Button variant="ghost" size="icon" className="size-12 shrink-0 rounded-xl" aria-label="Lämna passet" onClick={() => setPanel('leave')}>
                  <ChevronLeft className="size-6" aria-hidden />
                </Button>
                <p className="min-w-0 flex-1 truncate text-sm font-semibold">{props.title}</p>
                <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-sm font-semibold tabular-nums" aria-label={`Hela passet ${clockText(elapsed)}`}>
                  <Clock3 className="size-4 text-muted-foreground" aria-hidden />{clockText(elapsed)}
                </span>
                <Button variant="ghost" size="icon" className="size-12 shrink-0 rounded-xl" aria-label="Röst, vila och tempo" onClick={() => setPanel('settings')}>
                  <SlidersHorizontal className="size-5" aria-hidden />
                </Button>
              </header>

              {!!total && <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-muted" role="progressbar"
                aria-label="Klara set" aria-valuenow={done} aria-valuemax={total}>
                <div className="h-full rounded-full bg-brand" style={{ width: `${100 * done / total}%` }} />
              </div>}

              <div className="flex grow flex-col justify-center gap-3 py-4">
                {state.paused ? (
                  <div className="space-y-4 rounded-3xl bg-card p-6 text-center shadow-card">
                    <h1 className="text-2xl font-semibold">Passet är pausat</h1>
                    <p className="text-sm text-muted-foreground">{exercise.name} · Set {position.set + 1} av {exercise.sets.length}</p>
                    <Button className="h-14 w-full rounded-2xl" onClick={() => act({ type: 'resume' })}>Återuppta pass</Button>
                  </div>
                ) : rest ? (
                  <>
                    <section className="rounded-3xl bg-brand-soft p-6 text-center text-foreground">
                      <div className="mx-auto grid size-12 place-items-center rounded-full bg-surface text-brand"><Timer aria-hidden /></div>
                      <h1 className="mt-3 text-xl font-semibold">Vila</h1>
                      <p className="my-2 text-7xl font-semibold tracking-tight tabular-nums">{clockText(rest.leftMs, true)}</p>
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface" aria-hidden>
                        <div className="h-full rounded-full bg-brand" style={{ width: `${100 * rest.leftMs / rest.totalMs}%` }} />
                      </div>
                    </section>
                    <div className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-card">
                      {media && <ExerciseMedia exercise={media} />}
                      <div>
                        <p className="text-xs text-muted-foreground">Nästa set</p>
                        <p className="font-semibold">{exercise.name}</p>
                        <p className="text-sm text-muted-foreground">Set {position.set + 1} av {exercise.sets.length} · {row.count} {exercise.timed ? 'sekunder' : 'reps'}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-[auto_1fr] gap-2">
                      <Button variant="outline" className="h-14 rounded-2xl px-5" onClick={() => act({ type: 'extend-rest', seconds: 15 })}>+15 s</Button>
                      <Button className="h-14 rounded-2xl" onClick={() => act({ type: 'skip-rest' })}>Hoppa över vilan</Button>
                    </div>
                  </>
                ) : exercise ? (
                  <>
                    {media ? <ExerciseMedia key={media.slug} exercise={media} large focus />
                      : <div className="grid h-32 place-items-center rounded-2xl bg-brand-soft text-brand"><Dumbbell className="size-10" aria-hidden /></div>}
                    <div className="text-center">
                      <h1 className="text-3xl font-semibold leading-tight tracking-tight">{exercise.name}</h1>
                      <p className="mt-1 text-sm font-medium text-muted-foreground">
                        Set {position.set + 1} av {exercise.sets.length} · Mål {exercise.target} {exercise.timed ? 'sekunder' : 'reps'}
                      </p>
                      {exercise.instruction && <p className="mt-1 text-sm text-muted-foreground">{exercise.instruction}</p>}
                    </div>

                    {counting ? (
                      <div className="rounded-2xl bg-brand-soft p-3 text-center">
                        <p className="text-3xl font-semibold tabular-nums">
                          {exercise.timed ? clockText(Math.max(0, row.count * interval - row.activeMs), true) : `${Math.floor(row.activeMs / interval)} / ${row.count}`}
                        </p>
                        <p className="text-sm text-muted-foreground">{exercise.timed ? 'Tid kvar' : 'Reps i valt tempo'}{row.weight != null && ` · ${row.weight.toLocaleString('sv-SE')} kg`}</p>
                        {downMs && (
                          <div className="mt-2 flex gap-1" aria-hidden>
                            <div className={`h-1 rounded-full ${row.activeMs % interval < downMs ? 'bg-brand' : 'bg-surface'}`} style={{ flexGrow: downMs }} />
                            <div className={`h-1 rounded-full ${row.activeMs % interval >= downMs ? 'bg-brand' : 'bg-surface'}`} style={{ flexGrow: interval - downMs }} />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className={exercise.timed || starter ? 'grid gap-2' : 'grid grid-cols-2 gap-2'}>
                        <Stepper label={exercise.timed ? 'Sekunder' : 'Reps'} value={row.count} step={1} minimum={1}
                          onChange={(count) => act({ type: 'edit', position, count })} />
                        {!exercise.timed && !starter && <Stepper label="Vikt (kg)" value={row.weight ?? 0} step={0.5} minimum={0}
                          onChange={(weight) => act({ type: 'edit', position, weight: weight || null })} />}
                      </div>
                    )}

                    {state.phase === 'setup' ? (
                      <Button className="h-14 w-full rounded-2xl text-base" onClick={() => act({ type: 'start' })}>Starta passet</Button>
                    ) : state.phase === 'active' || state.phase === 'review' ? (
                      counting ? <Button variant="outline" className="h-14 w-full rounded-2xl text-base" onClick={() => act({ type: 'stop-counter' })}>Stoppa och rätta</Button>
                        : <Button className="h-14 w-full rounded-2xl text-base" disabled={row.count === 0} onClick={() => act({ type: 'complete' })}>Klar med setet</Button>
                    ) : row.status === 'skipped' ? (
                      <Button className="h-14 w-full rounded-2xl" onClick={() => act({ type: 'select', position })}>Välj det här setet</Button>
                    ) : row.status === 'done' ? (
                      <div className="grid gap-1">
                        <Button className="h-14 w-full rounded-2xl" onClick={() => openSets ? setPanel('overview') : finish()}>
                          {openSets ? 'Välj nästa set' : 'Avsluta passet'}
                        </Button>
                        <Button variant="ghost" className="h-12 w-full" onClick={() => act({ type: 'undo' })}>Ångra klar markering</Button>
                      </div>
                    ) : (
                      <div className="grid gap-2">
                        <Button className="h-14 w-full rounded-2xl text-base" onClick={() => act({ type: 'start-set' })}>Starta setet</Button>
                        {(exercise.timed || counterView.enabled) && (
                          <Button variant="outline" className="h-12 w-full rounded-2xl"
                            onClick={() => act({ type: 'start-set', ...(exercise.timed ? { intervalMs: 1000 } : repTempo(exercise.category, counterView.tempo)) })}>
                            {exercise.timed ? 'Starta tidtagning' : 'Starta repräkning'}
                          </Button>
                        )}
                      </div>
                    )}
                    {canNavigate && state.exercises.length > 1 && (
                      <nav className="flex justify-between gap-2" aria-label="Byt övning">
                        <Button variant="ghost" className="h-12 gap-1 px-2" disabled={position.exercise === 0} onClick={() => move(-1)}>
                          <ChevronLeft className="size-5" aria-hidden /> Föregående
                        </Button>
                        <Button variant="ghost" className="h-12 gap-1 px-2" disabled={position.exercise + 1 === state.exercises.length} onClick={() => move(1)}>
                          Nästa <ChevronRight className="size-5" aria-hidden />
                        </Button>
                      </nav>
                    )}
                  </>
                ) : (
                  <div className="space-y-4 rounded-3xl bg-card p-5 text-center shadow-card">
                    <h1 className="text-2xl font-semibold">Bygg ditt pass</h1>
                    <p className="text-sm text-muted-foreground">Välj en övning för att komma igång.</p>
                    <Button className="h-14 w-full rounded-2xl" onClick={() => setPanel('library')}>
                      <Plus className="mr-2 size-5" aria-hidden /> Lägg till övning
                    </Button>
                  </div>
                )}
              </div>

              <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-1 border-t border-border pt-1">
                <Button variant="ghost" className="h-12 gap-2 px-2" onClick={() => setPanel('overview')}>
                  <List className="size-5" aria-hidden /> Översikt
                </Button>
                {started && !state.paused && <Button variant="ghost" className="h-12 px-2" onClick={() => act({ type: 'pause' })}>
                  Pausa
                </Button>}
                {started && !state.paused && !rest && row?.status === 'pending' && (
                  <Button variant="ghost" className="h-12 px-2" onClick={() => act({ type: 'skip' })}>Hoppa över set</Button>
                )}
                {done > 0 && (openSets || state.paused || !!rest || row?.status !== 'done') && <Button variant="ghost" className="h-12 px-2" onClick={() => openSets ? setPanel('finish') : finish()}>Avsluta</Button>}
                {starter && started && <Button variant="outline" className="h-12 w-full rounded-xl" onClick={() => finish(true)}>Det gör ont</Button>}
              </footer>
            </div>
          )}

          {panel === 'settings' && <SessionSettings voice={voice} counter={counterView} onVoice={setVoiceSettings}
            onCounter={setCounterSettings} onClose={() => setPanel(null)} />}
          {panel === 'overview' && <SessionOverview workout={state} bySlug={bySlug} allowChanges={allowChanges}
            onSelect={(next) => { act({ type: 'select', position: next }); setPanel(null); }}
            onAddSet={(ei) => { act({ type: 'add-set', exercise: ei }); setPanel(null); }}
            onPick={() => setPanel('library')} onInfo={(item) => { setInfo(item); setPanel(null); }} onClose={() => setPanel(null)} />}
          {panel === 'library' && (
            <Sheet open onOpenChange={(open) => { if (!open) setPanel(null); }}>
              <SheetContent side="bottom" className="max-h-[85dvh] space-y-4 overflow-y-auto">
                <SheetTitle>Lägg till övning</SheetTitle>
                <SheetDescription>Välj en övning till ditt pass.</SheetDescription>
                <ExerciseLibrary catalog={catalog} onPick={(item) => {
                  const defaults = exerciseDefaults(item.category);
                  const added = props.onPickExercise?.(item) ?? {
                    ...item, target: defaults.reps, timed: defaults.timed, restSec: 75,
                    sets: Array.from({ length: defaults.sets }, () => newSet(defaults.reps)),
                  };
                  act({ type: 'add-exercise', exercise: added });
                  setPanel(null);
                }} />
              </SheetContent>
            </Sheet>
          )}
          {info && <ExerciseDetail exercise={info} exercises={catalog.exercises ?? []} onClose={() => { setInfo(null); setPanel('overview'); }} />}
          {(panel === 'leave' || panel === 'finish') && (
            <Sheet open onOpenChange={(open) => { if (!open) setPanel(null); }}>
              <SheetContent side="bottom" className="space-y-4">
                <SheetTitle>{panel === 'leave' ? 'Lämna passet' : 'Avsluta passet'}</SheetTitle>
                <SheetDescription>{panel === 'leave' ? 'Du kan återuppta passet från samma passvy.' : 'Du kan spara de set du har gjort.'}</SheetDescription>
                {panel === 'leave' ? (
                  <>
                    <Button className="h-12 w-full" onClick={() => { act({ type: 'pause' }); leave(); }}>Till träningen</Button>
                    <Button className="h-12 w-full" variant="outline" onClick={() => setPanel(null)}>Fortsätt passet</Button>
                    <details>
                      <summary className="flex min-h-12 cursor-pointer items-center text-sm text-destructive">Ta bort utkast</summary>
                      <Button variant="destructive" className="h-12 w-full" onClick={() => { save(null); leave(); }}>Ta bort passet</Button>
                    </details>
                  </>
                ) : (
                  <Button className="h-12 w-full" onClick={() => finish()}>Avsluta och visa sammanfattning</Button>
                )}
              </SheetContent>
            </Sheet>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function SessionLoading() {
  return <div className="grid min-h-[65dvh] place-items-center" role="status" aria-label="Hämtar passet">
    <Loader2 className="size-8 animate-spin text-muted-foreground" aria-hidden />
  </div>;
}
