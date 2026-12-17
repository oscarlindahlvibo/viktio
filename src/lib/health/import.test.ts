import { describe, expect, it } from 'vitest';
import type { HealthSample } from '@capgo/capacitor-health';
import { importWeights, stepKcal, summarizeHealthActivity, VIKTIO_HEALTH_SOURCE } from './import';

const day = '2026-12-16';
const time = (hm: string, date = day) => new Date(`${date}T${hm}:00`).toISOString();
const window = (start: string, end: string) => ({ start: time(start), end: time(end) });
const range = window('00:00', '23:59');

function sample(kind: 'steps' | 'calories' | 'weight', value: number, start: string, end: string, sourceId = 'example.watch'): HealthSample {
  return {
    dataType: kind, value, unit: { steps: 'count', calories: 'kilocalorie', weight: 'kilogram' }[kind] as HealthSample['unit'],
    startDate: time(start), endDate: time(end), sourceId,
  };
}

describe('import av hälsodata', () => {
  it('behåller stegtotalen men räknar endast steg utanför sparade pass i energin', () => {
    const [result] = summarizeHealthActivity(range, [sample('steps', 18000, '08:00', '11:00')], [],
      [window('08:30', '09:30'), window('09:00', '10:00')], 75);
    expect(result).toMatchObject({ date: day, steps: 18000, stepKcal: stepKcal(9000, 75), energyKcal: null });
  });

  it('räknar inte överlappande leverantörer eller energimätningar från Viktio två gånger', () => {
    const [result] = summarizeHealthActivity(range, [
      sample('steps', 12000, '09:00', '11:00'),
      sample('steps', 3000, '10:00', '11:00', 'example.phone'),
    ], [
      sample('calories', 120, '09:00', '09:30'),
      sample('calories', 35, '09:00', '09:30', 'example.phone'),
      sample('calories', 500, '10:00', '11:00', VIKTIO_HEALTH_SOURCE),
    ], [window('09:00', '09:15')], 75);
    expect(result).toMatchObject({ steps: 12000, stepKcal: stepKcal(9000, 75), energyKcal: 60 });
  });

  it('delar intervall över lokal midnatt', () => {
    const end = time('01:00', '2026-12-17');
    const steps = { ...sample('steps', 2000, '23:00', '23:59'), endDate: end };
    expect(summarizeHealthActivity({ ...range, end }, [steps], [], [], 75)).toMatchObject([
      { date: day, steps: 1000 }, { date: '2026-12-17', steps: 1000 },
    ]);
  });

  it('räknar inget extra när stegen och energin ligger helt inom ett pass', () => {
    const [result] = summarizeHealthActivity(range, [sample('steps', 11000, '10:00', '11:00')],
      [sample('calories', 500, '10:00', '11:00')], [window('10:00', '11:00')], 75);
    expect(result).toMatchObject({ steps: 11000, stepKcal: 0, energyKcal: 0 });
  });

  it('utelämnar egen och ogiltig vikt och slår ihop samma mättid', () => {
    const external = sample('weight', 75.54, '09:00', '09:00');
    expect(importWeights([
      external, external, { ...external, sourceId: undefined }, { ...external, startDate: 'fel' },
      sample('weight', 71, '10:00', '10:00', VIKTIO_HEALTH_SOURCE),
    ])).toEqual([{ logged_at: time('09:00'), weight_kg: 75.5 }]);
  });
});
