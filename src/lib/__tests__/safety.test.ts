import { describe, expect, it } from 'vitest';
import { goalPolicy } from '../safety';

const input = { heightCm: 200, weightKg: 90, sex: 'female', activity: 'light', today: new Date(2026, 11, 16, 0, 5) } as const;

describe('goal policy', () => {
  it('uses the local date and allows weight goals on the 18th birthday', () => {
    expect(goalPolicy({ ...input, dateOfBirth: '2008-12-17' })).toEqual({ allowed: false, reason: 'underage' });
    expect(goalPolicy({ ...input, dateOfBirth: '2008-12-16' })).toEqual({ allowed: true, reason: null });
  });

  it.each([null, '', '2026-12-17', '2008-02-30', '2009-02-29', '2008-12-16T00:00:00Z'])('blocks missing or invalid birth date %s', (dateOfBirth) => {
    expect(goalPolicy({ ...input, dateOfBirth }).reason).toBe('birth_date');
  });

  it('reaches the leap-day anniversary on 1 March in a non-leap year', () => {
    expect(goalPolicy({ ...input, dateOfBirth: '2008-02-29', today: new Date(2026, 1, 28) }).reason).toBe('underage');
    expect(goalPolicy({ ...input, dateOfBirth: '2008-02-29', today: new Date(2026, 2, 1) }).allowed).toBe(true);
  });

  it('checks both BMI thresholds without rounding to a display value', () => {
    const adult = { ...input, dateOfBirth: '1990-01-01' };
    expect(goalPolicy({ ...adult, weightKg: 73.99 }).reason).toBe('underweight');
    expect(goalPolicy({ ...adult, weightKg: 74 }).allowed).toBe(true);
    expect(goalPolicy({ ...adult, targetWeightKg: 73.99 }).reason).toBe('target_weight');
    expect(goalPolicy({ ...adult, targetWeightKg: 74 }).allowed).toBe(true);
    expect(goalPolicy({ ...adult, heightCm: 180, targetWeightKg: 59.94 }).allowed).toBe(true);
    expect(goalPolicy({ ...adult, heightCm: 0 }).reason).toBe('measurements');
  });
});
