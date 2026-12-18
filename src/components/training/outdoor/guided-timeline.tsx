import { durationText, stepLabel, totalSeconds, type GuidedWorkout, type StepKind } from '@/lib/outdoor/guided';
import { cn } from '@/lib/utils';

export const STEP_COLORS: Record<StepKind, string> = {
  warmup: 'bg-brand/30',
  easy: 'bg-brand/30',
  walk: 'bg-brand/30',
  cooldown: 'bg-brand/30',
  run: 'bg-brand',
  fast: 'bg-[#d9822b]',
};

/** The workout as a strip: each step's width follows its length, effort steps stand out. */
export function GuidedTimeline({ workout, progress, className }: { workout: Pick<GuidedWorkout, 'steps'>; progress?: number; className?: string }) {
  const total = totalSeconds(workout) || 1;
  return (
    <div className={cn('relative flex h-3 gap-px overflow-hidden rounded-full bg-muted', className)} aria-hidden>
      {workout.steps.map((step, index) => (
        <span key={index} className={cn('h-full', STEP_COLORS[step.kind])} style={{ width: `${(step.seconds / total) * 100}%` }} />
      ))}
      {progress !== undefined && <>
        <span className="absolute inset-y-0 right-0 bg-card/65" style={{ width: `${(1 - Math.min(1, progress)) * 100}%` }} />
        <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-foreground" style={{ left: `${Math.min(1, progress) * 100}%` }} />
      </>}
    </div>
  );
}

export function GuidedStepList({ workout }: { workout: GuidedWorkout }) {
  return (
    <ol className="space-y-1.5 text-sm">
      {workout.steps.map((step, index) => (
        <li key={index} className="flex items-center gap-3">
          <span className={cn('size-2.5 shrink-0 rounded-full', STEP_COLORS[step.kind])} aria-hidden />
          <span className="flex-1">{stepLabel(step.kind, workout.activity)}</span>
          <span className="tabular-nums text-muted-foreground">{durationText(step.seconds)}</span>
        </li>
      ))}
    </ol>
  );
}
