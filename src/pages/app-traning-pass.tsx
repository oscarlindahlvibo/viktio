import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/providers/auth-provider';
import { useExercises } from '@/components/training/exercise-library';
import { FocusSession, SessionLoading } from '@/components/training/session/focus-session';
import { StarterSession } from '@/components/training/starter-session';
import { exerciseDefaults, type CatalogExercise } from '@/lib/exercises';
import { useRouter, useSearchParams } from '@/lib/navigation';
import { STARTER_KEY } from '@/lib/starter-program';
import { supabase } from '@/lib/supabase/client';
import { programByKey, suggestWeight, type ProgramExercise } from '@/lib/training';
import type { TrainingSet } from '@/lib/types';
import { readWorkout } from '@/lib/workout/draft';
import { newSet, type SessionExercise } from '@/lib/workout/session';

type HistorySession = { completed_as_planned: boolean; training_sets: TrainingSet[] };

export default function TrainingSessionPage() {
  const { user, profile } = useAuth();
  const params = useSearchParams();
  if (!user) return null;
  const program = programByKey(params.get('program'));
  const dayIndex = Number(params.get('day') ?? 0);
  if (params.get('program') === STARTER_KEY) {
    return <StarterSession key={`${user.id}:${dayIndex}`} userId={user.id} day={dayIndex} />;
  }
  const day = program?.days[dayIndex] ?? null;
  const draftKey = `viktio.training.draft.v2:${user.id}:${day ? `${program?.key}:${dayIndex}` : 'free'}`;
  return <TrainingSession key={draftKey} userId={user.id} draftKey={draftKey} program={day ? program : null} dayIndex={dayIndex}
    weightKg={(profile?.id === user.id ? profile.current_weight_kg : null) ?? 75} />;
}

function buildExercise(pe: ProgramExercise, exercise: CatalogExercise | undefined, history: HistorySession[]): SessionExercise {
  const previous = history.map((session) => ({
    completedAsPlanned: session.completed_as_planned,
    sets: session.training_sets.filter((set) => set.completed && set.exercise_slug === pe.slug)
      .sort((a, b) => a.set_number - b.set_number),
  })).filter((session) => session.sets.length > 0);
  const previousSets = previous[0]?.sets ?? [];
  const suggestion = pe.timed ? null : suggestWeight(previous, pe.reps, pe.sets);
  return {
    slug: pe.slug,
    name: exercise?.name ?? pe.slug.replace(/-/g, ' '),
    category: exercise?.category ?? 'strength',
    target: pe.reps,
    timed: !!pe.timed,
    restSec: pe.restSec,
    previous: previousSets.map((set) => {
      const count = set.reps ?? set.duration_sec;
      return set.weight_kg ? `${set.weight_kg}×${count ?? '–'}` : String(count ?? '–');
    }).join(', ') || null,
    sets: Array.from({ length: pe.sets }, () => newSet(pe.reps, suggestion)),
  };
}

function TrainingSession({ userId, draftKey, program, dayIndex, weightKg }: {
  userId: string;
  draftKey: string;
  program: ReturnType<typeof programByKey>;
  dayIndex: number;
  weightKg: number;
}) {
  const router = useRouter();
  const day = program?.days[dayIndex];
  const catalog = useExercises();
  const [initial] = useState(() => readWorkout(draftKey));
  const [history, setHistory] = useState<HistorySession[] | null>(null);
  const bySlug = useMemo(() => Object.fromEntries((catalog.exercises ?? []).map((exercise) => [exercise.slug, exercise])), [catalog.exercises]);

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

  if (!initial && day && (!catalog.exercises || !history)) return <SessionLoading />;
  if (!initial && day && catalog.failed) return (
    <div className="mx-auto max-w-md space-y-3 p-4">
      <p role="alert">Övningarna kunde inte hämtas.</p>
      <Button className="min-h-12" onClick={catalog.reload}>Försök igen</Button>
      <Button variant="ghost" className="min-h-12" onClick={() => router.replace('/app/traning')}>Till träningen</Button>
    </div>
  );

  return <FocusSession draftKey={draftKey} initial={initial} catalog={catalog} weightKg={weightKg}
    title={day?.name ?? 'Eget pass'} name={day && program ? `${program.name}: ${day.name}` : 'Eget pass'}
    programKey={program?.key ?? null} programDay={day ? dayIndex : null}
    nextProgramDay={program ? (dayIndex + 1) % program.days.length : null}
    exercises={day?.exercises.map((pe) => buildExercise(pe, bySlug[pe.slug], history ?? [])) ?? []}
    onPickExercise={(exercise) => buildExercise({
      slug: exercise.slug, ...exerciseDefaults(exercise.category), restSec: 75,
    }, exercise, history ?? [])} />;
}
