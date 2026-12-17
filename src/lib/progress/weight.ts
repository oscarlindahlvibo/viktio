import { subMonths } from 'date-fns';
import { shiftLocalDate, toLocalDate } from '@/lib/dates';
import { positiveNumber } from '@/lib/safety';

export type DatedValue = { date: string; value: number };
export const WEIGHT_TREND_DAYS = 14;
export type WeightPeriod = 1 | 3 | 6 | 12 | 'all';
export const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

function dailyWeights(entries: readonly DatedValue[]) {
  const days = new Map<string, { sum: number; count: number }>();
  for (const { date, value } of entries) {
    if (!positiveNumber(value)) continue;
    const day = days.get(date) ?? { sum: 0, count: 0 };
    days.set(date, { sum: day.sum + value, count: day.count + 1 });
  }
  return [...days.keys()].sort().map((date) => {
    const { sum, count } = days.get(date)!;
    return { date, value: sum / count };
  });
}

// Weight each calendar day equally, even if several entries were recorded.
export function weightTrend(entries: readonly DatedValue[], today: string, period: WeightPeriod) {
  const days = dailyWeights(entries.filter(({ date }) => date <= today));
  const start = period === 'all' ? days[0]?.date ?? today : toLocalDate(subMonths(new Date(`${today}T12:00:00`), period));
  let windowStart = 0;
  let sum = 0;
  const trends = days.map((day, index) => {
    sum += day.value;
    const firstDay = shiftLocalDate(day.date, 1 - WEIGHT_TREND_DAYS);
    while (days[windowStart].date < firstDay) {
      sum -= days[windowStart++].value;
    }
    const count = index - windowStart + 1;
    return { x: dayNumber(day.date), average: count >= 2 ? sum / count : null };
  });
  const first = dayNumber(start);
  const last = dayNumber(today);
  const averageByDay = new Map(trends.map(({ x, average }) => [x, average]));
  const data = entries.filter(({ date, value }) => date >= start && date <= today && positiveNumber(value))
    .map(({ date, value }) => {
      const x = dayNumber(date);
      return { x, weight: value, average: averageByDay.get(x) ?? null };
    }).sort((a, b) => a.x - b.x);
  return { data, domain: [first === last ? first - 1 : first, last] as [number, number] };
}

export function weightGoalProgress(start: number, current: number, target: number) {
  const direction = target > start ? 1 : -1;
  const remaining = Math.max(0, (target - current) * direction);
  const percent = remaining === 0 ? 100 : Math.min(99, Math.max(0, Math.round(
    (current - start) * direction / Math.max(Math.abs(target - start), 0.001) * 100,
  )));
  return { remaining, percent };
}

export function forecastWeightGoal(entries: readonly DatedValue[], current: number, target: number, start: number, today: string) {
  const { remaining } = weightGoalProgress(start, current, target);
  if (!remaining) return null;
  const days = dailyWeights(entries.filter(({ date }) => date >= shiftLocalDate(today, -42) && date <= today));
  const latest = days.at(-1);
  if (days.length < 5 || !latest || dayNumber(today) - dayNumber(latest.date) > 10) return null;

  const firstDay = dayNumber(days[0].date);
  const samples = days.map(({ date, value }) => ({ x: dayNumber(date) - firstDay, value }));
  if (samples.at(-1)!.x < 28 || samples.some(({ x }, i) => i > 0 && x - samples[i - 1].x > 14)) return null;

  const meanX = samples.reduce((sum, { x }) => sum + x, 0) / samples.length;
  const meanY = samples.reduce((sum, { value }) => sum + value, 0) / samples.length;
  const covariance = samples.reduce((sum, { x, value }) => sum + (x - meanX) * (value - meanY), 0);
  const variance = samples.reduce((sum, { x }) => sum + (x - meanX) ** 2, 0);
  const slope = covariance / variance;
  const direction = Math.sign(target - current);
  if (slope * direction < 0.1 / 7 || (latest.value - days[0].value) * direction <= 0) return null;

  const daysToGoal = Math.ceil(remaining / Math.abs(slope));
  return daysToGoal <= 365 ? shiftLocalDate(today, daysToGoal) : null;
}
