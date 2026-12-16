import { setPointEngineConfig } from './points';
import type { FoodLogEntry, FoodSourceInfo, LocalFoodSearchResult, MealType } from './types';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase/client';

// Calls a Supabase Edge Function and throws with the server's error message on failure.
export async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload = await error.context.json().catch(() => null);
      throw new Error(payload?.error || error.message);
    }
    throw error;
  }
  return data as T;
}

// Typed RPC contracts shared with the food UI. Each call runs with the caller's RLS.

export async function getFoodSourceInfo(foodId: string): Promise<FoodSourceInfo | null> {
  const { data, error } = await supabase.rpc('food_source_info', { p_food_id: foodId });
  if (error) throw error;
  return (data?.[0] as FoodSourceInfo) ?? null;
}

export async function searchLocalFoods(query: string, limit = 30): Promise<LocalFoodSearchResult[]> {
  const { data, error } = await supabase.rpc('search_foods', { p_query: query, p_limit: limit });
  if (error) throw error;
  return data ?? [];
}

/** Full latest food_log snapshots, one per food/recipe; quantity/unit/meal_type are the last choice. */
export async function getRecentFoods(limit = 20): Promise<FoodLogEntry[]> {
  const { data, error } = await supabase.rpc('recent_foods', { p_limit: limit });
  if (error) throw error;
  return data ?? [];
}

/** Returns rows copied, or 0 for an empty source or a retry inside ten seconds. */
export async function copyFoodLog(from: string, to: string, meal: MealType | null = null): Promise<number> {
  const { data, error } = await supabase.rpc('copy_food_log', { p_from: from, p_to: to, p_meal: meal });
  if (error) throw error;
  return data;
}

export async function getRecipePointsForUser(recipeId: string): Promise<import('./types').PersonalRecipePoints> {
  const { data, error } = await supabase.rpc('recipe_points_for_user', { p_recipe_id: recipeId });
  if (error) throw error;
  if (!data) throw new Error('Receptet kunde inte läsas');
  return data;
}
export async function saveIngredientCorrection(ingredientId: string, foodId: string, weightG: number): Promise<void> {
  if (!Number.isFinite(weightG) || weightG <= 0 || weightG > 100000) throw new Error('Ange en giltig vikt i gram');
  const { error } = await supabase.rpc('save_ingredient_correction', {
    p_ingredient_id: ingredientId, p_food_id: foodId, p_weight_g: weightG,
  });
  if (error) throw error;
}

let activeEngineId: string | null = null;
export const POINT_ENGINE_CHANGED = 'viktio:point-engine-changed';

/** Fetch before writes; failed engine reads must not silently create v1 snapshots. */
export async function loadActivePointEngine() {
  const { data, error } = await supabase.rpc('active_engine_config');
  if (error) throw error;
  if (!data?.id || !data?.rules || !['v1', 'v2'].includes(data.version)) throw new Error('Poängmotorn kunde inte läsas');
  const config = { version: data.version, rules: data.rules } as import('./types').PointEngineConfig;
  setPointEngineConfig(config);
  if (activeEngineId !== data.id) {
    activeEngineId = data.id;
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(POINT_ENGINE_CHANGED));
  }
  return { config, engineVersionId: data.id as string };
}
