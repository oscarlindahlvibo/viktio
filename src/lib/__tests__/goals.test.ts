import { describe, expect, it, vi } from 'vitest';
import { computeGoals, type GoalInput } from '../goals';

vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));

const today = new Date(2026, 11, 16);
const input: GoalInput = {
  dateOfBirth: '2008-12-16',
  sex: 'female',
  heightCm: 150,
  weightKg: 50,
  activityLevel: 'sedentary',
  pace: 'fast',
};

describe('automatic goals', () => {
  it('creates a budget at the energy floor on the 18th birthday', () => {
    expect(computeGoals(input, today)).toMatchObject({
      calorie_target: 1500, daily_points_budget: 34, weekly_points_pool: 14,
    });
  });

  it('creates no weight loss goal while the age or BMI rules block it', () => {
    expect(computeGoals({ ...input, dateOfBirth: '2008-12-17' }, today)).toBeNull();
    expect(computeGoals({ ...input, weightKg: 40 }, today)).toBeNull();
    expect(computeGoals({ ...input, targetWeightKg: 40 }, today)).toBeNull();
  });
});
