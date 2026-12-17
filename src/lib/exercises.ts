import type { Exercise } from '@/lib/types';

export type CatalogExercise = Exercise & {
  slug: string;
  images?: string[] | null;
  primary_muscles?: string[] | null;
  secondary_muscles?: string[] | null;
  common_mistakes?: string[] | null;
  easier_variant?: string | null;
  harder_variant?: string | null;
};

export const CATEGORY_LABELS: Record<string, string> = {
  strength: 'Styrka',
  core: 'Bål',
  hiit: 'Intervall',
  cardio: 'Kondition',
  mobility: 'Rörlighet',
};
export const LEVEL_LABELS = { beginner: 'Nybörjare', intermediate: 'Medel', advanced: 'Avancerad' };
export const LOCATION_LABELS = { home: 'Hemma', gym: 'Gym', both: 'Hemma och på gym', outdoors: 'Utomhus' };

export const equipmentOptions = (exercise: CatalogExercise) =>
  (exercise.equipment ?? '').split(' / ').filter(Boolean).map((part) => part === 'Inget' ? 'Ingen utrustning' : part);

export interface ExerciseFilters {
  query: string;
  muscle: string;
  equipment: string;
  location: string;
  level: string;
}

export const EMPTY_EXERCISE_FILTERS: ExerciseFilters = {
  query: '',
  muscle: '',
  equipment: '',
  location: '',
  level: '',
};

function normalize(text: string) {
  return text.toLocaleLowerCase('sv').normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

export function filterExercises(exercises: readonly CatalogExercise[], filters: ExerciseFilters) {
  const words = normalize(filters.query).trim().split(/\s+/).filter(Boolean);
  return exercises.filter((exercise) => {
    const equipment = equipmentOptions(exercise);
    const searchable = normalize([
      exercise.name, exercise.slug, exercise.muscle_group, ...equipment,
      ...(exercise.primary_muscles ?? []), ...(exercise.secondary_muscles ?? []),
      CATEGORY_LABELS[exercise.category],
    ].join(' '));
    return words.every((word) => searchable.includes(word))
      && (!filters.muscle || filters.muscle === exercise.muscle_group)
      && (!filters.equipment || equipment.includes(filters.equipment))
      && (!filters.level || filters.level === exercise.level)
      && (!filters.location || filters.location === exercise.location
        || (exercise.location === 'both' && ['home', 'gym'].includes(filters.location)));
  });
}

export function resolveExerciseVariant(value: string, exercises: readonly CatalogExercise[]) {
  if (!value.startsWith('slug:')) return { label: value, exercise: undefined };
  const slug = value.slice('slug:'.length);
  const exercise = exercises.find((item) => item.slug === slug);
  return { label: exercise?.name ?? 'Varianten är inte tillgänglig.', exercise };
}

export function exerciseDefaults(category: string) {
  if (category === 'cardio') return { sets: 1, reps: '60', timed: true };
  if (['core', 'hiit', 'mobility'].includes(category)) return { sets: 3, reps: '30', timed: true };
  return { sets: 3, reps: '8–12', timed: false };
}
