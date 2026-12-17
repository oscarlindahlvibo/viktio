import { useEffect, useState } from 'react';
import { Activity, CircleDot, Dumbbell, HeartPulse, Move, Pause, Play } from 'lucide-react';
import type { CatalogExercise } from '@/lib/exercises';

const CATEGORY_ICONS = {
  strength: Dumbbell,
  core: CircleDot,
  hiit: Activity,
  cardio: HeartPulse,
  mobility: Move,
};

const PHASE_MS = 1600;

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function CategoryIcon({ exercise, large }: { exercise: CatalogExercise; large: boolean }) {
  const Icon = CATEGORY_ICONS[exercise.category as keyof typeof CATEGORY_ICONS] ?? Move;
  return (
    <span aria-hidden className={large
      ? 'grid h-28 place-items-center rounded-2xl bg-brand-soft text-brand'
      : 'grid size-12 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand'}>
      <Icon className={large ? 'size-9' : 'size-5'} />
    </span>
  );
}

/** Thumbnail in lists; start and end frame that fade into each other in the detail view. */
export function ExerciseMedia({ exercise, large = false, focus = false }: { exercise: CatalogExercise; large?: boolean; focus?: boolean }) {
  const images = (exercise.images ?? []).filter(Boolean);
  const [phase, setPhase] = useState(0);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const animated = large && images.length > 1 && playing;

  useEffect(() => {
    setPhase(0);
  }, [exercise.slug]);

  useEffect(() => {
    if (!animated) return;
    const timer = window.setInterval(() => setPhase((value) => (value + 1) % images.length), PHASE_MS);
    return () => window.clearInterval(timer);
  }, [animated, images.length]);

  if (images.length === 0) return <CategoryIcon exercise={exercise} large={large} />;

  if (!large) {
    return (
      <img src={images[0]} alt="" loading="lazy" decoding="async"
        className="h-12 w-12 shrink-0 rounded-xl bg-[#ECEAE4] object-cover" />
    );
  }

  const labels = ['Startläge', 'Slutläge'];
  return (
    <figure className="space-y-2">
      <div className={`relative mx-auto aspect-square w-full overflow-hidden rounded-2xl bg-[#ECEAE4] ${focus ? 'max-w-[min(100%,36dvh)]' : 'max-w-sm'}`}>
        {images.map((src, index) => (
          <img key={src} src={src} decoding="async"
            alt={`${exercise.name}, ${(labels[index] ?? `bild ${index + 1}`).toLocaleLowerCase('sv-SE')}`}
            aria-hidden={index !== phase}
            className={`absolute inset-0 size-full object-contain transition-opacity duration-700 ease-in-out motion-reduce:transition-none ${index === phase ? 'opacity-100' : 'opacity-0'}`} />
        ))}
      </div>
      {images.length > 1 && !focus && (
        <figcaption className="flex items-center justify-center gap-2">
          <div role="group" aria-label="Välj bild" className="flex gap-1 rounded-xl bg-muted p-1">
            {images.slice(0, 2).map((src, index) => (
              <button key={src} type="button" aria-pressed={index === phase}
                onClick={() => { setPlaying(false); setPhase(index); }}
                className={`min-h-9 rounded-lg px-3 text-xs font-medium ${index === phase ? 'bg-surface text-foreground shadow-sm' : 'text-muted-foreground'}`}>
                {labels[index]}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setPlaying((value) => !value)}
            aria-label={playing ? 'Pausa rörelsen' : 'Spela rörelsen'}
            className="grid size-9 place-items-center rounded-xl bg-muted text-foreground">
            {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          </button>
        </figcaption>
      )}
    </figure>
  );
}
