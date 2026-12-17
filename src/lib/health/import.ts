import type { HealthSample } from '@capgo/capacitor-health';
import { shiftLocalDate, toLocalDate } from '@/lib/dates';

export const VIKTIO_HEALTH_SOURCE = 'se.vibogruppen.viktio';
export const STEP_BASELINE = 6000;

export function stepKcal(steps: number, weightKg: number): number {
  return Math.round(Math.max(steps - STEP_BASELINE, 0) * 0.04 * ((weightKg || 75) / 75));
}

export type HealthWindow = { start: string; end: string };

export function importWeights(samples: HealthSample[]) {
  // Health stores expose the time of the measurement, which is also the existing DB import key.
  const entries = new Map<string, number>();
  for (const sample of samples) {
    const time = Date.parse(sample.startDate);
    const kg = Math.round(sample.value * 10) / 10;
    if (sample.sourceId && sample.sourceId !== VIKTIO_HEALTH_SOURCE
        && Number.isFinite(time) && sample.unit === 'kilogram' && Number.isFinite(kg) && kg > 0) {
      entries.set(new Date(time).toISOString(), kg);
    }
  }
  return Array.from(entries, ([logged_at, weight_kg]) => ({ logged_at, weight_kg }));
}

type Metric = 'steps' | 'energy';
type Event = { time: number; kind: Metric | 'pass'; rate: number; delta: 1 | -1 };

function eventsFor(samples: HealthSample[], rangeStart: number, rangeEnd: number, kind: Metric): Event[] {
  return samples.flatMap((sample): Event[] => {
    if (!sample.sourceId || sample.sourceId === VIKTIO_HEALTH_SOURCE || !Number.isFinite(sample.value) || sample.value <= 0
        || sample.unit !== (kind === 'steps' ? 'count' : 'kilocalorie')) return [];
    const start = Date.parse(sample.startDate);
    const end = Date.parse(sample.endDate);
    const first = Math.max(start, rangeStart);
    const last = Math.min(end, rangeEnd);
    if (!(last > first)) return [];
    const rate = sample.value / (end - start);
    return [{ time: first, kind, rate, delta: 1 }, { time: last, kind, rate, delta: -1 }];
  });
}

function updateRates(rates: Map<number, number>, { rate, delta }: Event) {
  const count = (rates.get(rate) ?? 0) + delta;
  if (count) rates.set(rate, count);
  else rates.delete(rate);
}

export function summarizeHealthActivity(
  range: HealthWindow, steps: HealthSample[], energy: HealthSample[], sessions: HealthWindow[], weightKg: number,
) {
  const start = Date.parse(range.start);
  const end = Date.parse(range.end);
  const events = [...eventsFor(steps, start, end, 'steps'), ...eventsFor(energy, start, end, 'energy')];
  for (const session of sessions) {
    const first = Math.max(start, Date.parse(session.start));
    const last = Math.min(end, Date.parse(session.end));
    if (last > first) {
      events.push({ time: first, kind: 'pass', rate: 0, delta: 1 }, { time: last, kind: 'pass', rate: 0, delta: -1 });
    }
  }

  events.sort((a, b) => a.time - b.time);
  const rates = { steps: new Map<number, number>(), energy: new Map<number, number>() };
  const days = new Map<string, { steps: number; extraSteps: number; energy: number; hasEnergy: boolean }>();
  let passes = 0;
  let previous = start;
  for (const event of events) {
    const stepsPerMs = Math.max(0, ...rates.steps.keys());
    const energyPerMs = Math.max(0, ...rates.energy.keys());
    while (previous < event.time && (stepsPerMs || energyPerMs)) {
      const date = toLocalDate(new Date(previous));
      const midnight = Date.parse(`${shiftLocalDate(date, 1)}T00:00:00`);
      const until = Math.min(event.time, midnight);
      const duration = until - previous;
      const day = days.get(date) ?? { steps: 0, extraSteps: 0, energy: 0, hasEnergy: false };
      day.steps += stepsPerMs * duration;
      day.hasEnergy ||= energyPerMs > 0;
      if (!passes) {
        day.energy += energyPerMs * duration;
        if (!energyPerMs) day.extraSteps += stepsPerMs * duration;
      }
      days.set(date, day);
      previous = until;
    }

    if (event.kind === 'pass') passes += event.delta;
    else updateRates(rates[event.kind], event);
    previous = event.time;
  }

  return Array.from(days, ([date, day]) => ({
    date,
    start: new Date(`${date}T00:00:00`).toISOString(),
    end: new Date(`${shiftLocalDate(date, 1)}T00:00:00`).toISOString(),
    steps: day.steps > 0 ? Math.round(day.steps) : null,
    stepKcal: stepKcal(Math.round(day.extraSteps), weightKg),
    energyKcal: day.hasEnergy ? Math.round(day.energy) : null,
  }));
}
