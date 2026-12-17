import { Check, ChevronRight, Info, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import type { CatalogExercise } from '@/lib/exercises';
import type { Position, Workout } from '@/lib/workout/session';

export function SessionOverview({ workout, bySlug, allowChanges, onSelect, onAddSet, onPick, onInfo, onClose }: {
  workout: Workout;
  bySlug: Record<string, CatalogExercise>;
  allowChanges: boolean;
  onSelect: (position: Position) => void;
  onAddSet: (exercise: number) => void;
  onPick: () => void;
  onInfo: (exercise: CatalogExercise) => void;
  onClose: () => void;
}) {
  const canChoose = (workout.phase === 'ready' || workout.phase === 'setup') && !workout.paused;
  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="bottom" className="max-h-[85dvh] space-y-4 overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <SheetTitle>Passöversikt</SheetTitle>
        <SheetDescription>Här ser du alla övningar och set.</SheetDescription>
        {workout.exercises.map((exercise, ei) => (
          <section key={ei} className="space-y-2 rounded-2xl bg-card p-3 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold">{exercise.name}</h3>
                <p className="text-sm text-muted-foreground">{exercise.sets.length} × {exercise.target} {exercise.timed ? 'sekunder' : 'reps'}</p>
                {exercise.previous && <p className="text-xs text-muted-foreground">Förra gången · {exercise.previous}</p>}
              </div>
              {bySlug[exercise.slug] && <Button variant="ghost" size="icon" className="size-12 shrink-0"
                aria-label={`Instruktioner för ${exercise.name}`} onClick={() => onInfo(bySlug[exercise.slug])}>
                <Info className="size-5" aria-hidden />
              </Button>}
            </div>
            {exercise.sets.map((set, si) => (
              <Button key={si} variant="outline" className="flex h-auto min-h-12 w-full justify-between gap-2 px-3"
                disabled={!canChoose} onClick={() => onSelect({ exercise: ei, set: si })}>
                <span>Set {si + 1} · {set.count} {exercise.timed ? 's' : 'reps'}{set.weight != null && ` · ${set.weight.toLocaleString('sv-SE')} kg`}</span>
                {set.status === 'done' ? <Check className="size-4 text-brand" aria-label="Klart" />
                  : set.status === 'skipped' ? <span className="text-xs">Överhoppat</span>
                    : <ChevronRight className="size-4" aria-hidden />}
              </Button>
            ))}
            {allowChanges && <Button variant="ghost" className="min-h-12" disabled={!canChoose} onClick={() => onAddSet(ei)}>
              <Plus className="mr-2 size-4" aria-hidden /> Lägg till set
            </Button>}
          </section>
        ))}
        {allowChanges && <Button variant="outline" className="min-h-12 w-full" disabled={!canChoose} onClick={onPick}>
          <Plus className="mr-2 size-4" aria-hidden /> Lägg till övning
        </Button>}
      </SheetContent>
    </Sheet>
  );
}
