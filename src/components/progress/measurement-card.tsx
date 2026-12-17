import { Ruler } from 'lucide-react';
import type { ReactNode } from 'react';
import { Line, LineChart, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { measurementHistory } from '@/lib/progress/measurements';
import { dayNumber } from '@/lib/progress/weight';
import { card, numberFormat, sectionTitle } from './presentation';

const changeFormat = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 1, signDisplay: 'exceptZero' });

export function MeasurementCard({ history, action }: { history: ReturnType<typeof measurementHistory>; action: ReactNode }) {
  return (
    <section aria-labelledby="progress-measurements" className={card}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="progress-measurements" className={sectionTitle}>Kroppsmått</h2>
        {action}
      </div>
      <div className="mt-2 divide-y divide-border">
        {history.filter(({ kind, latest }) => kind === 'waist' || kind === 'hip' || latest != null)
          .map(({ kind, label, latest, series, change }) => (
            <div key={kind} className="flex min-h-[72px] items-center justify-between gap-3 py-2">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-category-progress-soft text-category-progress">
                  <Ruler size={17} aria-hidden />
                </span>
                <div>
                  <h3 className="text-sm font-semibold">{label}</h3>
                  <p className="text-xs text-muted-foreground">
                    {latest == null ? 'Inget mått loggat' : `${numberFormat.format(latest)} cm`}
                  </p>
                </div>
              </div>
              {change != null && (
                <div className="flex items-center gap-2">
                  <div className="h-8 w-14 sm:w-20" aria-hidden>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={series.map(({ date, value }) => ({ x: dayNumber(date), value }))} margin={{ top: 4, bottom: 4, left: 2, right: 2 }}>
                        <XAxis dataKey="x" type="number" domain={['dataMin - 1', 'dataMax + 1']} hide />
                        <YAxis domain={['dataMin - 0.5', 'dataMax + 0.5']} hide />
                        <Line type="linear" dataKey="value" stroke="hsl(var(--category-progress))" dot={false} strokeWidth={2} isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="text-right">
                    <p className="whitespace-nowrap text-sm font-medium tabular-nums">{changeFormat.format(change)} cm</p>
                    <p className="text-xs text-muted-foreground">sedan start</p>
                  </div>
                </div>
              )}
            </div>
          ))}
      </div>
    </section>
  );
}
