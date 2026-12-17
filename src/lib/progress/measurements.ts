import { toLocalDate } from '@/lib/dates';
import { positiveNumber } from '@/lib/safety';
import type { WeightEntry } from '@/lib/types';

export const measureKinds = [
  { kind: 'waist', label: 'Midja', legacy: 'waist_cm' },
  { kind: 'hip', label: 'Höft', legacy: 'hip_cm' },
  { kind: 'chest', label: 'Bröst', legacy: 'chest_cm' },
  { kind: 'upper_arm', label: 'Överarm', legacy: 'arm_cm' },
  { kind: 'thigh', label: 'Lår', legacy: 'thigh_cm' },
] as const;

export type MeasureKind = (typeof measureKinds)[number]['kind'];
export type BodyMeasurement = { kind: MeasureKind; value_cm: number; logged_at: string };
export type LegacyMeasurement = { logged_at: string } & Record<(typeof measureKinds)[number]['legacy'], number | null>;
export type ProgressWeight = Pick<WeightEntry, 'id' | 'logged_at' | 'weight_kg' | 'waist_cm' | 'note'>;

export function measurementHistory(
  rows: readonly BodyMeasurement[], legacy: readonly LegacyMeasurement[], weights: readonly ProgressWeight[], today: string,
) {
  return measureKinds.map(({ kind, label, legacy: key }) => {
    const values: { timestamp: string; value: number }[] = [];
    for (const row of legacy) {
      const value = row[key];
      if (positiveNumber(value)) values.push({ timestamp: row.logged_at, value });
    }
    if (kind === 'waist') {
      for (const row of weights) {
        if (positiveNumber(row.waist_cm)) values.push({ timestamp: row.logged_at, value: row.waist_cm });
      }
    }
    for (const row of rows) {
      if (row.kind === kind && positiveNumber(row.value_cm)) values.push({ timestamp: row.logged_at, value: row.value_cm });
    }
    const series = values.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
      .map(({ timestamp, value }) => ({ date: toLocalDate(new Date(timestamp)), value }))
      .filter(({ date }) => date <= today);
    const latest = series.at(-1)?.value;
    const change = latest != null && series.length > 1 ? latest - series[0].value : null;
    return { kind, label, series, latest, change };
  });
}
