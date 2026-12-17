import { Scale, Target } from 'lucide-react';
import type { ReactNode } from 'react';
import { calendarDate, monthYear, numberFormat } from './presentation';

interface GoalCardProps {
  start: number | null;
  current: number | null;
  target: number | null;
  progress: { remaining: number; percent: number } | null;
  forecast: string | null;
  canSetTarget: boolean;
  weightAction: ReactNode;
  targetAction: ReactNode;
}

export function GoalCard({ start, current, target, progress, forecast, canSetTarget, weightAction, targetAction }: GoalCardProps) {
  return (
    <section aria-labelledby="progress-goal" className="relative overflow-hidden rounded-[1.75rem] bg-category-progress-soft p-5 text-category-progress sm:p-6">
      <div className="relative z-10 flex min-h-24 flex-col justify-center pr-24">
        <h2 id="progress-goal" className="flex items-center gap-2 text-sm font-semibold">
          {target != null ? <Target size={17} aria-hidden /> : <Scale size={17} aria-hidden />}
          {target != null || canSetTarget ? 'Mitt viktmål' : 'Min vikt'}
        </h2>
        <p className="mt-1 whitespace-nowrap text-[2.4rem] font-semibold leading-none tabular-nums tracking-tight">
          {current == null ? '—' : numberFormat.format(current)}
          {current != null && <span className="ml-1.5 text-lg font-medium">kg</span>}
        </p>
        <p className="mt-1 text-xs">{current != null ? 'Nuvarande vikt' : 'Ingen vikt registrerad'}</p>
      </div>
      <img src="/illustrations/goal.webp" alt="" className="pointer-events-none absolute right-3 top-2 size-28 object-contain sm:right-6" />
      <dl className="mt-4 flex gap-6 border-t border-category-progress/25 pt-3">
        <div>
          <dt className="text-xs">Startvikt</dt>
          <dd className="mt-0.5 text-base font-semibold tabular-nums">{start == null ? '—' : `${numberFormat.format(start)} kg`}</dd>
        </div>
        {(target != null || canSetTarget) && <div>
          <dt className="text-xs">Målvikt</dt>
          <dd className="mt-0.5 text-base font-semibold tabular-nums">{target == null ? '—' : `${numberFormat.format(target)} kg`}</dd>
        </div>}
      </dl>
      {progress && (
        <div className="mt-4">
          <div className="mb-1.5 flex justify-between gap-2 text-sm font-medium">
            <span>{progress.remaining > 0 ? `${numberFormat.format(progress.remaining)} kg kvar` : 'Mål uppnått'}</span>
            <span>{progress.percent} %</span>
          </div>
          <div role="progressbar" aria-label="Framsteg mot viktmålet" aria-valuenow={progress.percent} className="h-2 overflow-hidden rounded-full bg-category-progress/20">
            <div className="h-full rounded-full bg-category-progress" style={{ width: `${progress.percent}%` }} />
          </div>
          {forecast && (
            <p className="mt-2 text-xs">
              Uppskattat mål i {monthYear.format(calendarDate(forecast))} om trenden fortsätter.
            </p>
          )}
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {weightAction}
        {canSetTarget && targetAction}
      </div>
    </section>
  );
}
