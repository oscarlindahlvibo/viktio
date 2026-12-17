import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ChevronLeft, ChevronRight, CircleDot, Dumbbell, HeartPulse, Move, Search } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import {
  CATEGORY_LABELS, EMPTY_EXERCISE_FILTERS, LEVEL_LABELS, LOCATION_LABELS,
  equipmentOptions, filterExercises, resolveExerciseVariant,
  type CatalogExercise, type ExerciseFilters,
} from '@/lib/exercises';

const CATEGORY_ICONS = {
  strength: Dumbbell,
  core: CircleDot,
  hiit: Activity,
  cardio: HeartPulse,
  mobility: Move,
};

export function useExercises() {
  const [exercises, setExercises] = useState<CatalogExercise[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let cancelled = false;
    supabase.from('exercises').select('*').not('slug', 'is', null).order('name').then(({ data, error }) => {
      if (cancelled) return;
      setFailed(!!error);
      setExercises((data as CatalogExercise[]) ?? []);
    });
    return () => { cancelled = true; };
  }, [revision]);

  return {
    exercises,
    failed,
    reload: () => {
      setFailed(false);
      setExercises(null);
      setRevision((value) => value + 1);
    },
  };
}

function ExerciseIcon({ exercise, large = false }: { exercise: CatalogExercise; large?: boolean }) {
  const Icon = CATEGORY_ICONS[exercise.category as keyof typeof CATEGORY_ICONS] ?? Move;
  return (
    <span aria-hidden className={large
      ? 'grid h-28 place-items-center rounded-2xl bg-brand-soft text-brand'
      : 'grid size-12 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand'}>
      <Icon className={large ? 'size-9' : 'size-5'} />
    </span>
  );
}

export function ExerciseDetail({ exercise, exercises, onClose }: {
  exercise: CatalogExercise;
  exercises: readonly CatalogExercise[];
  onClose: () => void;
}) {
  const [variants, setVariants] = useState<CatalogExercise[]>([]);
  const current = variants[variants.length - 1] ?? exercise;
  const title = useRef<HTMLHeadingElement>(null);
  const didMount = useRef(false);

  useEffect(() => {
    if (didMount.current) title.current?.focus();
    didMount.current = true;
  }, [current.slug]);

  const [restoreFocus] = useState(() => document.activeElement);
  const subtitle = [
    CATEGORY_LABELS[current.category], equipmentOptions(current).join(' · '),
    current.level && LEVEL_LABELS[current.level],
    current.location && LOCATION_LABELS[current.location],
  ].filter(Boolean).join(' · ');

  const variantsToShow = [
    { heading: 'Lättare variant', value: current.easier_variant },
    { heading: 'Svårare variant', value: current.harder_variant },
  ];

  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="bottom" className="max-h-[85dvh] space-y-4 overflow-y-auto motion-reduce:animate-none"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          title.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          if (restoreFocus instanceof HTMLElement && restoreFocus.isConnected) {
            event.preventDefault();
            restoreFocus.focus();
          }
        }}>
        {variants.length > 0 && (
          <Button type="button" variant="ghost" className="-ml-2 min-h-11 gap-1" onClick={() => setVariants((path) => path.slice(0, -1))}>
            <ChevronLeft className="size-4" aria-hidden /> Tillbaka till {variants[variants.length - 2]?.name ?? exercise.name}
          </Button>
        )}
        <div id={`ovning-${current.slug}`}>
          <SheetTitle ref={title} tabIndex={-1}>{current.name}</SheetTitle>
          <SheetDescription className="mt-1 pr-9">{subtitle}</SheetDescription>
        </div>
        <ExerciseIcon exercise={current} large />
        {current.description && <p className="text-sm leading-relaxed">{current.description}</p>}
        {current.instructions.length > 0 && (
          <section>
            <h3 className="mb-1 font-semibold">Så gör du</h3>
            <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed marker:text-muted-foreground">
              {current.instructions.map((step) => <li key={step}>{step}</li>)}
            </ol>
          </section>
        )}
        {!!current.common_mistakes?.length && (
          <section>
            <h3 className="mb-1 font-semibold">Vanliga misstag</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed marker:text-muted-foreground">
              {current.common_mistakes.map((mistake) => <li key={mistake}>{mistake}</li>)}
            </ul>
          </section>
        )}
        {variantsToShow.map(({ heading, value }) => {
          if (!value) return null;
          const { label, exercise: target } = resolveExerciseVariant(value, exercises);
          return (
            <section key={heading}>
              <h3 className="font-semibold">{heading}</h3>
              {target ? (
                <a className="inline-flex min-h-11 items-center gap-1 rounded text-sm font-medium text-brand underline underline-offset-4"
                  href={`#ovning-${target.slug}`}
                  onClick={(event) => {
                    event.preventDefault();
                    setVariants((path) => [...path, target]);
                  }}>
                  {label}<ChevronRight className="size-4" aria-hidden />
                </a>
              ) : <p className="mt-1 text-sm leading-relaxed">{label}</p>}
            </section>
          );
        })}
        {(current.primary_muscles?.length || current.secondary_muscles?.length || current.muscle_group) && (
          <section>
            <h3 className="mb-1 font-semibold">Muskler</h3>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-muted-foreground">Primärt</dt>
                <dd>{current.primary_muscles?.length ? current.primary_muscles.join(', ') : current.muscle_group}</dd>
              </div>
              {!!current.secondary_muscles?.length && (
                <div>
                  <dt className="text-muted-foreground">Sekundärt</dt>
                  <dd>{current.secondary_muscles.join(', ')}</dd>
                </div>
              )}
            </dl>
          </section>
        )}
      </SheetContent>
    </Sheet>
  );
}

function filterOptions(values: (string | null)[]) {
  return [...new Set(values.filter((value): value is string => !!value))]
    .sort((a, b) => a.localeCompare(b, 'sv')).map((value) => [value, value]);
}

export function ExerciseLibrary({ catalog, onPick }: {
  catalog: ReturnType<typeof useExercises>;
  onPick?: (exercise: CatalogExercise) => void;
}) {
  const { exercises, failed, reload } = catalog;
  const [filters, setFilters] = useState(EMPTY_EXERCISE_FILTERS);
  const [selected, setSelected] = useState<CatalogExercise | null>(null);

  const options = useMemo(() => ({
    muscle: filterOptions((exercises ?? []).map((exercise) => exercise.muscle_group)),
    equipment: filterOptions((exercises ?? []).flatMap(equipmentOptions)),
    location: Object.entries({ home: LOCATION_LABELS.home, gym: LOCATION_LABELS.gym, outdoors: LOCATION_LABELS.outdoors }),
    level: Object.entries(LEVEL_LABELS),
  }), [exercises]);
  const filtered = useMemo(() => filterExercises(exercises ?? [], filters), [exercises, filters]);

  const filterLabels = [
    ['muscle', 'Muskelgrupp'],
    ['equipment', 'Utrustning'],
    ['location', 'Plats'],
    ['level', 'Nivå'],
  ] as const;

  const changeFilter = (key: keyof ExerciseFilters, value: string) => {
    setFilters((previous) => ({ ...previous, [key]: value }));
  };

  if (failed) return (
    <div className="space-y-2">
      <p role="alert" className="text-sm">Övningarna kunde inte hämtas.</p>
      <Button type="button" variant="outline" onClick={reload}>Försök igen</Button>
    </div>
  );
  if (!exercises) return <p role="status" className="text-sm text-muted-foreground">Hämtar övningar</p>;

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search aria-hidden className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" aria-label="Sök övning, muskel eller utrustning" value={filters.query}
          onChange={(event) => changeFilter('query', event.target.value)}
          placeholder="Sök övning, muskel eller utrustning" className="h-11 rounded-xl pl-9" />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {filterLabels.map(([key, label]) => (
          <label key={key} className="min-w-0 space-y-1 text-xs font-medium">
            <span>{label}</span>
            <select className="h-11 w-full rounded-xl border border-input bg-card px-2 text-sm text-card-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
              value={filters[key]} onChange={(event) => changeFilter(key, event.target.value)}>
              <option value="">Alla</option>
              {options[key].map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </label>
        ))}
      </div>
      <div role="status" className="flex min-h-9 items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>{filtered.length === 0 ? 'Inga övningar matchar.' : `${filtered.length} ${filtered.length === 1 ? 'övning' : 'övningar'}`}</span>
        {Object.values(filters).some(Boolean) && (
          <Button type="button" variant="ghost" onClick={() => setFilters(EMPTY_EXERCISE_FILTERS)}>Rensa filter</Button>
        )}
      </div>
      <ul className="space-y-2">
        {filtered.map((ex) => (
          <li key={ex.id}>
            <button type="button" onClick={() => onPick ? onPick(ex) : setSelected(ex)}
              className="flex w-full items-center gap-3 rounded-3xl bg-card p-3 text-left text-card-foreground shadow-card hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
              <ExerciseIcon exercise={ex} />
              <span className="min-w-0 grow">
                <span className="block text-sm font-semibold">{ex.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {[ex.muscle_group, ...equipmentOptions(ex)].filter(Boolean).join(' · ')}
                </span>
              </span>
              {onPick ? <span className="text-xs font-medium text-brand">Lägg till</span> : <ChevronRight className="size-4 shrink-0 text-brand" aria-hidden />}
            </button>
          </li>
        ))}
      </ul>
      {selected && <ExerciseDetail exercise={selected} exercises={exercises} onClose={() => setSelected(null)} />}
    </div>
  );
}
