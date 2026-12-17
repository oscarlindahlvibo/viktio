import { describe, expect, it } from 'vitest';
import { measurementHistory } from './measurements';
import { parsePositiveDecimal } from './number';

describe('kroppsmått', () => {
  it('visar historik från viktlogg, livsstil och nya kroppsmått i datumordning', () => {
    const rows = measurementHistory([
      { kind: 'waist', value_cm: 87, logged_at: '2026-12-16T12:00:00Z' },
      { kind: 'hip', value_cm: 98, logged_at: '2026-12-15T12:00:00Z' },
      { kind: 'hip', value_cm: 300, logged_at: '2026-12-20T12:00:00Z' },
    ], [
      { waist_cm: 90, hip_cm: null, chest_cm: 101, arm_cm: null, thigh_cm: null, logged_at: '2026-12-13T12:00:00Z' },
    ], [
      { id: 'valid', waist_cm: 92, weight_kg: 80, note: null, logged_at: '2026-12-11T12:00:00Z' },
      { id: 'invalid', waist_cm: -1, weight_kg: 80, note: null, logged_at: '2026-12-17T12:00:00Z' },
    ], '2026-12-17');
    expect(rows[0]).toMatchObject({ kind: 'waist', latest: 87, change: -5, series: [
      { date: '2026-12-11', value: 92 }, { date: '2026-12-13', value: 90 }, { date: '2026-12-16', value: 87 },
    ] });
    expect(rows[1]).toMatchObject({ kind: 'hip', latest: 98, change: null });
    expect(rows[2]).toMatchObject({ kind: 'chest', latest: 101, change: null });
  });

  it('läser svenska och internationella decimalvärden med hela inmatningen validerad', () => {
    expect(parsePositiveDecimal(' 87,4 ')).toBe(87.4);
    expect(parsePositiveDecimal('87.4')).toBe(87.4);
    for (const invalid of ['', '0', '-1', 'Infinity', '1e3', '87 kg', '0x10', '87.1,2', '500,1']) {
      expect(parsePositiveDecimal(invalid, 500)).toBeNull();
    }
  });
});
