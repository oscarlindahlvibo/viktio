import { getRecipePointsForUser } from '@/lib/api';
import { supabase } from '@/lib/supabase/client';
import { shiftLocalDate } from '@/lib/dates';
import {
  foodLogAmounts, foodLogPoints, portionGrams, searchFoodMatches,
  type FoodFavoriteTarget, type LogNutrition, type RecentFood,
} from '@/lib/food-log';
import { recipeLogAmounts } from '@/lib/log-context';
import {
  copyWeekItems, plannedRecipePortions, shoppingCheckKey, shoppingItems,
  type PlanItem, type PlanItemValues, type PlannedDiaryRow, type ShoppingIngredient, type ShoppingItem,
} from '@/lib/meal-plan';
import type { Food, PointEngineConfig, Recipe, SavedMealItem } from '@/lib/types';

type PlanTarget = FoodFavoriteTarget & { name: string; recent?: RecentFood };
export type { PlanTarget };

export async function readPlan(userId: string, week: string) {
  const { data: plan, error } = await supabase.from('meal_plans').select('id')
    .eq('user_id', userId).eq('week_start', week).maybeSingle();
  if (error) throw error;
  if (!plan) return { id: null, items: [] as PlanItem[] };

  const result = await supabase.from('meal_plan_items')
    .select('id, meal_plan_id, day_of_week, meal_type, food_id, recipe_id, saved_meal_id, name, points, diary_rows')
    .eq('meal_plan_id', plan.id).order('created_at').order('id');
  if (result.error) throw result.error;
  return { id: plan.id as string, items: (result.data ?? []) as PlanItem[] };
}

export async function getPlanId(userId: string, week: string) {
  const { data, error } = await supabase.from('meal_plans')
    .upsert({ user_id: userId, week_start: week }, { onConflict: 'user_id,week_start' })
    .select('id').single();
  if (error) throw error;
  return data.id as string;
}

export async function copyPreviousWeek(userId: string, week: string) {
  const { items } = await readPlan(userId, shiftLocalDate(week, -7));
  if (!items.length) return 0;
  const destination = await getPlanId(userId, week);
  const { count, error } = await supabase.from('meal_plan_items').upsert(copyWeekItems(items, destination), {
    onConflict: 'meal_plan_id,copied_from', ignoreDuplicates: true, count: 'exact',
  });
  if (error) throw error;
  return count ?? 0;
}

const emptyValues = { food_id: null, recipe_id: null, saved_meal_id: null, engine_version_id: null, nutrition_snapshot: null };

export async function preparePlanRows(target: PlanTarget, quantity: number, config?: PointEngineConfig, engineVersionId?: string | null): Promise<PlannedDiaryRow[]> {
  if (target.recent) {
    const row = target.recent;
    if (row.nutrition_snapshot?.kcal === null) throw new Error('Varans energivärde är okänt');
    return [{
      ...emptyValues, name: row.name, food_id: row.food_id, recipe_id: row.recipe_id,
      unit: row.unit, quantity: row.quantity * quantity,
      weight_g: row.weight_g == null ? null : row.weight_g * quantity,
      points: row.points * quantity, kcal: row.kcal * quantity, protein_g: row.protein_g * quantity,
      carbohydrate_g: row.carbohydrate_g * quantity, fat_g: row.fat_g * quantity, fiber_g: row.fiber_g * quantity,
      nutrition_snapshot: row.nutrition_snapshot, engine_version_id: row.engine_version_id,
    }];
  }

  if (target.column === 'saved_meal_id') {
    const { data, error } = await supabase.from('saved_meal_items')
      .select('food_id, recipe_id, saved_meal_id, name, quantity, unit, weight_g, points, kcal, protein_g')
      .eq('saved_meal_id', target.id).order('id');
    if (error) throw error;
    if (!data?.length) throw new Error('Måltiden har inga matvaror än');
    return (data as SavedMealItem[]).map((row) => ({
      ...emptyValues, ...row, quantity: row.quantity * quantity,
      weight_g: row.weight_g == null ? null : row.weight_g * quantity,
      points: row.points * quantity, kcal: row.kcal * quantity, protein_g: row.protein_g * quantity,
      carbohydrate_g: 0, fat_g: 0, fiber_g: 0,
    }));
  }

  if (target.column === 'recipe_id') {
    const { data, error } = await supabase.from('recipes').select('*').eq('id', target.id).single();
    if (error) throw error;
    // The preview uses the same personal, engine-bound figures as the database triggers.
    const personal = await getRecipePointsForUser(target.id);
    if (personal.total_points == null || personal.kcal_per_serving == null) {
      throw new Error('Receptet saknar näringsunderlag och kan inte planeras ännu');
    }
    const recipe = { ...data, ...personal } as Recipe;
    return [{
      ...emptyValues, recipe_id: recipe.id, name: recipe.name, unit: 'portioner', weight_g: null,
      engine_version_id: recipe.engine_version_id ?? engineVersionId ?? null,
      ...recipeLogAmounts(recipe, quantity),
    }];
  }

  const [foodResult, nutritionResult] = await Promise.all([
    supabase.from('foods').select('id, name, zero_point, manual_points, serving_size_g, serving_description').eq('id', target.id).single(),
    supabase.from('food_nutrition').select('*').eq('food_id', target.id)
      .order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (foodResult.error || nutritionResult.error) throw new Error('Kunde inte läsa varan');
  const food = foodResult.data as Food;
  const nutrition = nutritionResult.data as LogNutrition | null;
  const weight = portionGrams(food) * quantity;
  const points = foodLogPoints(nutrition, weight, food.zero_point, food.manual_points, config);
  const amounts = foodLogAmounts(nutrition, weight);
  if (points == null || amounts.kcal == null) throw new Error('Varans energivärde är okänt');
  return [{
    ...emptyValues, food_id: food.id, name: food.name, quantity, unit: 'serving', weight_g: weight,
    points, kcal: amounts.kcal, protein_g: amounts.protein_g ?? 0, carbohydrate_g: amounts.carbohydrate_g ?? 0,
    fat_g: amounts.fat_g ?? 0, fiber_g: amounts.fiber_g ?? 0, engine_version_id: engineVersionId ?? null,
    nutrition_snapshot: { ...nutrition, serving_size_g: portionGrams(food) },
  }];
}

export async function savePlanItem(planId: string, id: string, item: PlanItemValues) {
  const { error } = await supabase.from('meal_plan_items')
    .upsert({ ...item, meal_plan_id: planId, id }, { onConflict: 'id', ignoreDuplicates: true });
  if (error) throw error;
}

export async function logPlanItem(item: PlanItem, today: string, config?: PointEngineConfig, engineVersionId?: string | null) {
  if (!item.diary_rows?.length) {
    const target = item.recipe_id ? { column: 'recipe_id' as const, id: item.recipe_id }
      : item.food_id ? { column: 'food_id' as const, id: item.food_id } : null;
    if (!target) throw new Error('Den äldre planraden saknar en vara eller ett recept att logga');
    const rows = await preparePlanRows({ ...target, name: item.name }, 1, config, engineVersionId);
    const { error } = await supabase.from('meal_plan_items').update({
      diary_rows: rows,
      points: rows.reduce((sum, row) => sum + row.points, 0),
    }).eq('id', item.id).is('diary_rows', null);
    if (error) throw error;
  }

  const { data, error } = await supabase.rpc('log_meal_plan_item', { p_item: item.id, p_today: today });
  if (error) throw error;
  return (data ?? []) as string[];
}

export async function searchPlanTargets(term: string, userId: string): Promise<PlanTarget[]> {
  const pattern = `%${term.replace(/[\\%_]/g, '\\$&')}%`;
  const [foodMatches, recipes, meals] = await Promise.all([
    searchFoodMatches(term, 12),
    supabase.from('recipes').select('id, name').ilike('name', pattern).order('name').limit(12),
    supabase.from('saved_meals').select('id, name').eq('user_id', userId).ilike('name', pattern).order('name').limit(12),
  ]);
  if (recipes.error || meals.error) throw new Error('Kunde inte söka efter recept eller sparade måltider');
  const foodQuery = supabase.from('foods').select('id, name, brand');
  const foods = foodMatches?.length === 0 ? { data: [], error: null }
    : await (foodMatches ? foodQuery.in('id', foodMatches.map(({ id }) => id))
      : foodQuery.ilike('name', pattern).order('name').limit(12));
  if (foods.error) throw new Error('Kunde inte söka efter varor');
  const byId = new Map((foods.data ?? []).map((food) => [food.id, food]));
  const orderedFoods = foodMatches?.flatMap(({ id }) => {
    const food = byId.get(id);
    return food ? [food] : [];
  }) ?? foods.data ?? [];

  return [
    ...(meals.data ?? []).map((meal) => ({ ...meal, column: 'saved_meal_id' as const })),
    ...(recipes.data ?? []).map((recipe) => ({ ...recipe, column: 'recipe_id' as const })),
    ...orderedFoods.map(({ id, name, brand }) => ({ id, name: brand ? `${name} · ${brand}` : name, column: 'food_id' as const })),
  ];
}

export async function readShoppingItems(items: PlanItem[]) {
  const portions = plannedRecipePortions(items);
  const ids = [...portions.keys()];
  if (!ids.length) return { items: [], incomplete: false };
  const [recipes, ingredients] = await Promise.all([
    supabase.from('recipes').select('id, servings').in('id', ids),
    supabase.from('recipe_ingredients').select('recipe_id, food_id, raw_text, weight_g, food:foods(name, category:food_categories(name))')
      .in('recipe_id', ids),
  ]);
  if (recipes.error || ingredients.error) throw new Error('Kunde inte läsa ingredienserna');
  const rows = (ingredients.data ?? []) as unknown as ShoppingIngredient[];
  const recipesWithIngredients = new Set(rows.map((row) => row.recipe_id));
  return {
    items: shoppingItems(portions, new Map((recipes.data ?? []).map((recipe) => [recipe.id, recipe.servings])), rows),
    incomplete: ids.some((id) => !recipesWithIngredients.has(id)),
  };
}

export async function readShoppingChecks(planId: string) {
  const list = await supabase.from('shopping_lists').select('id').eq('meal_plan_id', planId).maybeSingle();
  if (list.error) throw list.error;
  if (!list.data) return new Set<string>();
  const { data, error } = await supabase.from('shopping_list_items').select('ingredient_key')
    .eq('shopping_list_id', list.data.id).eq('checked', true);
  if (error) throw error;
  return new Set<string>((data ?? []).map(({ ingredient_key }) => ingredient_key));
}

export async function setShoppingCheck(planId: string, item: ShoppingItem, checked: boolean) {
  const list = await supabase.from('shopping_lists')
    .upsert({ meal_plan_id: planId, name: 'Veckans inköp' }, { onConflict: 'meal_plan_id' }).select('id').single();
  if (list.error) throw list.error;
  const { error } = await supabase.from('shopping_list_items').upsert({
    shopping_list_id: list.data.id, ingredient_key: shoppingCheckKey(item),
    name: item.name, amount: item.grams == null ? null : `${Math.round(item.grams)} g`, category: item.category, checked,
  }, { onConflict: 'shopping_list_id,ingredient_key' });
  if (error) throw error;
}
