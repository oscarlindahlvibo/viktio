import { loadActivePointEngine } from './api';
import { supabase } from '@/lib/supabase/client';
import {
  calculateBMI,
  calculateBMR,
  calculateCalorieTarget,
  calculateDailyPoints,
  calculateProteinTarget,
  calculateTDEE,
  calculateWeeklyPoints,
} from '@/lib/health';
import { ageOnLocalDate, goalPolicy } from '@/lib/safety';
import type { ActivityLevel, Sex, WeightLossPace } from '@/lib/types';

export interface GoalInput {
  sex: Sex;
  dateOfBirth: string;
  heightCm: number;
  weightKg: number;
  targetWeightKg?: number | null;
  activityLevel: ActivityLevel;
  pace: WeightLossPace;
}

export function computeGoals(input: GoalInput, today = new Date()) {
  const age = ageOnLocalDate(input.dateOfBirth, today);
  const policy = goalPolicy({ ...input, today, activity: input.activityLevel });
  if (age === null || !policy.allowed) return null;
  const bmr = calculateBMR(input.sex, input.weightKg, input.heightCm, age);
  const tdee = calculateTDEE(bmr, input.activityLevel);
  const calorieTarget = calculateCalorieTarget(tdee, input.pace);
  const dailyPoints = calculateDailyPoints(calorieTarget);
  return {
    bmi: calculateBMI(input.weightKg, input.heightCm),
    bmr,
    tdee,
    calorie_target: calorieTarget,
    daily_points_budget: dailyPoints,
    weekly_points_pool: calculateWeeklyPoints(dailyPoints),
    protein_target_g: calculateProteinTarget(input.weightKg),
  };
}

export async function saveGoals(userId: string, goals: NonNullable<ReturnType<typeof computeGoals>>) {
  const engine = await loadActivePointEngine();
  const daily = calculateDailyPoints(goals.calorie_target, engine.config.version);
  goals = { ...goals, daily_points_budget: daily, weekly_points_pool: calculateWeeklyPoints(daily) };
  const { data: existing, error: readError } = await supabase.from('user_goals').select('id').eq('user_id', userId).maybeSingle();
  if (readError) throw readError;
  const { error } = existing
    ? await supabase.from('user_goals').update({ ...goals, updated_at: new Date().toISOString() }).eq('id', existing.id)
    : await supabase.from('user_goals').insert({ user_id: userId, ...goals });
  if (error) throw error;
}

// Keeps the profile weight and the points budget in step with a newly logged weight.
export async function updateWeightAndGoals(userId: string, weightKg: number) {
  const { data: profile, error } = await supabase.from('profiles')
    .update({ current_weight_kg: weightKg }).eq('id', userId)
    .select('sex, date_of_birth, height_cm, target_weight_kg, activity_level, weight_loss_pace, points_paused')
    .single();
  if (error) throw error;
  if (!profile?.sex || !profile.date_of_birth || !profile.height_cm || profile.points_paused) return;
  const goals = computeGoals({
    sex: profile.sex,
    dateOfBirth: profile.date_of_birth,
    heightCm: profile.height_cm,
    weightKg,
    targetWeightKg: profile.target_weight_kg,
    activityLevel: profile.activity_level ?? 'moderate',
    pace: profile.weight_loss_pace ?? 'moderate',
  });
  if (goals) await saveGoals(userId, goals);
}
