import { useState } from 'react';
import { ChartNoAxesCombined } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { WEIGHT_TREND_DAYS, weightTrend, type DatedValue, type WeightPeriod } from '@/lib/progress/weight';
import { card, numberFormat, sectionTitle } from './presentation';

const periods: { value: WeightPeriod; short: string; label: string }[] = [
  { value: 1, short: '1 mån', label: '1 månad' },
  { value: 3, short: '3 mån', label: '3 månader' },
  { value: 6, short: '6 mån', label: '6 månader' },
  { value: 12, short: '1 år', label: '1 år' },
  { value: 'all', short: 'Allt', label: 'Allt' },
];
const accent = 'hsl(var(--category-progress))';
const tick = { fontSize: 11, fill: 'hsl(var(--muted-foreground))' };
const axisDate = (day: number) => new Date(Math.round(day) * 86_400_000 + 43_200_000);
const axisFormatter = new Intl.DateTimeFormat('sv-SE', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const tooltipFormatter = new Intl.DateTimeFormat('sv-SE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function WeightChart({ weights, today, target }: { weights: DatedValue[]; today: string; target: number | null }) {
  const [period, setPeriod] = useState<WeightPeriod>(3);
  const { data, domain } = weightTrend(weights, today, period);
  const [first, last] = domain;
  const ticks = [...new Set([first, Math.round(first + (last - first) / 3), Math.round(first + (last - first) * 2 / 3), last])];
  const formatRange = last - first > 370
    ? new Intl.DateTimeFormat('sv-SE', { month: 'short', year: '2-digit', timeZone: 'UTC' })
    : axisFormatter;

  return (
    <section aria-labelledby="progress-weight-chart" className={card}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="progress-weight-chart" className={sectionTitle}>Viktkurva</h2>
        <span className="rounded-full bg-category-progress-soft px-2.5 py-1 text-xs font-medium text-category-progress">kg</span>
      </div>
      <div role="group" aria-label="Period för viktkurvan" className="grid grid-cols-5 gap-0.5 rounded-2xl bg-muted p-1">
        {periods.map(({ value, short, label }) => (
          <button key={value} type="button" aria-pressed={period === value} aria-label={label} onClick={() => setPeriod(value)}
            className={`min-h-11 rounded-xl text-xs ${period === value ? 'bg-category-progress-soft font-semibold text-category-progress' : 'text-muted-foreground'}`}>
            {short}
          </button>
        ))}
      </div>
      {data.length > 0 ? (
        <>
          <div className="mt-4 h-[190px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} accessibilityLayer margin={{ top: 8, right: 16, bottom: 1, left: 0 }}>
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="x" type="number" domain={domain} ticks={ticks} tickFormatter={(day) => formatRange.format(axisDate(day))}
                  tick={tick} axisLine={false} tickLine={false} tickMargin={8} interval="preserveStartEnd" />
                <YAxis width={35} domain={[(min: number) => Math.floor(min - 1), (max: number) => Math.ceil(max + 1)]}
                  tickCount={5} tickFormatter={(kg) => numberFormat.format(kg)} tick={tick} axisLine={false} tickLine={false} />
                <Tooltip
                  labelFormatter={(day) => tooltipFormatter.format(axisDate(Number(day)))}
                  formatter={(kg: number) => `${numberFormat.format(kg)} kg`}
                  contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 12, fontSize: 12 }}
                  itemStyle={{ color: 'hsl(var(--card-foreground))' }}
                />
                {target != null && <ReferenceLine y={target} stroke={accent} strokeDasharray="5 5" ifOverflow="extendDomain" />}
                <Line type="linear" dataKey="average" name={`${WEIGHT_TREND_DAYS} dagars snitt`} stroke={accent} strokeWidth={2.5} dot={false} isAnimationActive={false} />
                <Line type="linear" dataKey="weight" name="Mätning" stroke="none"
                  dot={{ fill: accent, stroke: 'hsl(var(--card))', r: 3.5 }}
                  activeDot={{ fill: accent, stroke: 'hsl(var(--card))', strokeWidth: 2, r: 5 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <li className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-category-progress" aria-hidden />Mätning</li>
            <li className="flex items-center gap-1"><span className="w-3 border-t-2 border-category-progress" aria-hidden />{WEIGHT_TREND_DAYS} dagars snitt</li>
            {target != null && <li className="flex items-center gap-1"><span className="w-3 border-t border-dashed border-category-progress" aria-hidden />Målvikt</li>}
          </ul>
        </>
      ) : (
        <div className="mt-4 grid min-h-32 place-items-center rounded-2xl border border-dashed border-border px-4 py-5 text-center">
          <div>
            <ChartNoAxesCombined aria-hidden size={24} className="mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm font-medium">{weights.length ? 'Inga mätningar i perioden' : 'Din viktkurva börjar här'}</p>
            <p className="mt-1 text-xs text-muted-foreground">{weights.length ? 'Välj en längre period för att se äldre mätningar.' : 'När du loggar vikt visas dina mätningar här.'}</p>
          </div>
        </div>
      )}
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Vikten kan svänga från dag till dag. Det är normalt.</p>
    </section>
  );
}

