import { describe, expect, it } from 'vitest';
import { CARB_TARGETS, DEFAULT_DIET, dailyTargets, dietSettings, effectiveDiet, fastingStatus, recipeSuitability, restrictiveAllowed, trackingSummary, validFastingDays, windowTimes, fastingReferenceKcal, type DietProfile, type SafetyFlags } from './index';
import { computeGoals } from '@/lib/goals';
import type { UserGoal } from '@/lib/types';
import { windowReminder } from './reminders';
const now = new Date(2026, 11, 17, 12);
const flags: SafetyFlags = { pregnant: false, breastfeeding: false, type1_diabetes: false, eating_disorder: false };
const profile = { date_of_birth: '1990-01-01', points_paused: false, nutrition_safety: flags } as DietProfile;
const goal = { ...computeGoals({ sex: 'female', dateOfBirth: '1990-01-01', heightCm: 170, weightKg: 80, activityLevel: 'moderate', pace: 'moderate' }, now)!, id: 'keep-out' } as UserGoal;
describe('diet goals and safety', () => {
  it('defaults to points and strips database fields from write payloads', () => {
    expect(dietSettings(null)).toEqual(DEFAULT_DIET);
    expect(dietSettings(goal)).not.toHaveProperty('id');
    expect(dailyTargets(goal, DEFAULT_DIET).points).toBe(goal.daily_points_budget);
    expect(dailyTargets(goal, DEFAULT_DIET).kcal).toBe(goal.calorie_target);
  });
  it.each(Object.entries(CARB_TARGETS))('sets %s carbs without changing energy or historical values', (level, grams) => {
    const before = JSON.stringify(goal);
    const settings = { ...DEFAULT_DIET, tracking_mode: 'carbs' as const, carb_level: level as keyof typeof CARB_TARGETS };
    const targets = dailyTargets(goal, settings);
    expect(targets.carbs).toBe(grams);
    expect(targets.kcal).toBe(goal.calorie_target);
    expect(trackingSummary(settings, targets, { carbs: grams + 5, points: 2, kcal: 400 })).toMatchObject({ remaining: 0, over: 5, unit: 'g kolhydrater' });
    expect(JSON.stringify(goal)).toBe(before);
  });
  it('shows missing goals as unknown and raises protein within the same energy goal', () => {
    expect(dailyTargets(null, DEFAULT_DIET).kcal).toBeNull();
    expect(trackingSummary(DEFAULT_DIET, dailyTargets(null, DEFAULT_DIET), { points: 0, carbs: 0, kcal: 0 }).remaining).toBeNull();
    const balanced = dailyTargets(goal, DEFAULT_DIET);
    const high = dailyTargets(goal, { ...DEFAULT_DIET, tracking_mode: 'calories', macro_profile: 'high_protein' });
    expect(high.kcal).toBe(balanced.kcal);
    expect(high.protein).toBeGreaterThan(balanced.protein!);
    expect(Math.abs(high.protein! * 4 + high.carbs! * 4 + high.fat! * 9 - high.kcal!)).toBeLessThan(12);
  });
  it.each(Object.keys(flags) as (keyof SafetyFlags)[])('blocks %s', (key) => {
    expect(restrictiveAllowed({ ...profile, nutrition_safety: { ...flags, [key]: true } }, now)).toBe(false);
  });
  it('blocks unreviewed safety, paused goals, minors and missing birthdays; allows an adult', () => {
    expect(restrictiveAllowed(profile, now)).toBe(true);
    for (const patch of [{ nutrition_safety: null }, { points_paused: true }, { date_of_birth: '2008-12-18' }, { date_of_birth: null }]) {
      const p = { ...profile, ...patch };
      expect(restrictiveAllowed(p, now)).toBe(false);
      expect(effectiveDiet({ ...DEFAULT_DIET, carb_level: 'strict', fasting_mode: '16:8' }, p, now)).toMatchObject({ carb_level: 'moderate', fasting_mode: 'none' });
    }
  });
});
describe('fasting in local calendar time', () => {
  it('switches exactly at opening and closing', () => {
    const settings = { ...DEFAULT_DIET, fasting_mode: '16:8' as const };
    expect(fastingStatus(settings, new Date(2026, 11, 17, 9, 59))!.eating).toBe(false);
    expect(fastingStatus(settings, new Date(2026, 11, 17, 10))!.eating).toBe(true);
    expect(fastingStatus(settings, new Date(2026, 11, 17, 18))!.eating).toBe(false);
    expect(fastingStatus(settings, new Date(2026, 11, 17, 18))!.nextChange).toEqual(new Date(2026, 11, 18, 10));
  });
  it('handles a window through midnight and the DST transition', () => {
    const settings = { ...DEFAULT_DIET, fasting_mode: '14:10' as const, fasting_window_start: '20:00' };
    expect(fastingStatus(settings, new Date(2026, 2, 29, 5))!.eating).toBe(true);
    expect(fastingStatus(settings, new Date(2026, 2, 29, 5))!.nextChange).toEqual(new Date(2026, 2, 29, 6));
    expect(fastingStatus(settings, new Date(2026, 11, 18, 6))!.eating).toBe(false);
  });
  it('validates 5:2 across the week boundary and keeps the existing energy floor', () => {
    expect(validFastingDays([1, 4])).toBe(true);
    for (const days of [[1], [1, 1], [1, 2], [6, 0], [1, 4, 6], [1, 7], [1, NaN]]) expect(validFastingDays(days)).toBe(false);
    const settings = { ...DEFAULT_DIET, fasting_mode: '5:2' as const };
    expect(fastingStatus(settings, now)).toMatchObject({ lowEnergyDay: true, label: '5:2 · lågenergidag' });
    expect(fastingStatus(settings, now)!.nextChange).toEqual(new Date(2026, 11, 18));
    expect(dailyTargets(goal, settings).kcal).toBe(goal.calorie_target);
    expect(fastingStatus({ ...settings, fasting_days: [] }, now)).toBeNull();
    expect(fastingStatus(DEFAULT_DIET, now)).toBeNull();
    expect(fastingStatus({ ...settings, fasting_mode: '16:8', fasting_window_start: '' }, now)).toBeNull();
  });
  it('formats the full window across midnight and keeps 5:2 references separate from targets', () => {
    expect(windowTimes({ ...DEFAULT_DIET, fasting_mode: '14:10', fasting_window_start: '20:30' })).toBe('20:30–06:30');
    expect(fastingReferenceKcal('female')).toBe(500);
    expect(fastingReferenceKcal('male')).toBe(600);
    expect(fastingReferenceKcal('other')).toBeNull();
  });
  it('generates only a window opening reminder with its own ID', () => {
    expect(windowReminder(DEFAULT_DIET)).toBeNull();
    expect(windowReminder({ ...DEFAULT_DIET, fasting_mode: '16:8', fasting_window_start: '12:30:00' }, now)).toMatchObject({ id: 2501, schedule: { at: new Date(2026, 11, 17, 12, 30) } });
    expect(windowReminder({ ...DEFAULT_DIET, fasting_mode: '16:8', fasting_window_start: '10:00' }, now)!.schedule.at).toEqual(new Date(2026, 11, 18, 10));
  });
});
describe('recipe matching', () => {
  it('uses inclusive per-portion thresholds and never treats unknown nutrition as zero', () => {
    expect(recipeSuitability({ carbs_per_serving: 10, protein_per_serving: 30 }, DEFAULT_DIET)).toMatchObject({ lchf: true, highProtein: true });
    for (const value of [null, undefined, NaN, -1]) expect(recipeSuitability({ carbs_per_serving: value, protein_per_serving: value }, DEFAULT_DIET)).toMatchObject({ lchf: false, highProtein: false });
    expect(recipeSuitability({ carbs_per_serving: 0, protein_per_serving: 40, unmatched_count: 1 }, DEFAULT_DIET)).toMatchObject({ lchf: false, highProtein: false });
    expect(recipeSuitability({ carbs_per_serving: 10.1, protein_per_serving: 29.9 }, DEFAULT_DIET)).toMatchObject({ lchf: false, highProtein: false });
    expect(recipeSuitability({ carbs_per_serving: 7 }, { ...DEFAULT_DIET, tracking_mode: 'carbs', carb_level: 'strict' }).fits).toBe(false);
    expect(recipeSuitability({ protein_per_serving: 29 }, { ...DEFAULT_DIET, tracking_mode: 'calories', macro_profile: 'high_protein' }).fits).toBe(false);
  });
});
