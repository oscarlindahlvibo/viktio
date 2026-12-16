import { supabase } from './supabase/client';
import { shiftLocalDate } from './dates';
import type { FoodLogEntry, MealType } from './types';

export type PlannedDiaryRow = Omit<FoodLogEntry, 'id' | 'user_id' | 'created_at' | 'logged_at' | 'meal_type'>;

export interface PlanItemValues {
  day_of_week: number;
  meal_type: MealType;
  recipe_id: string | null;
  food_id: string | null;
  saved_meal_id: string | null;
  name: string;
  points: number;
  diary_rows: PlannedDiaryRow[] | null;
}

export interface PlanItem extends PlanItemValues {
  id: string;
  meal_plan_id: string;
}

export interface ShoppingIngredient {
  recipe_id: string;
  food_id: string | null;
  raw_text: string | null;
  weight_g: number | null;
  food: { name: string; category: { name: string } | null } | null;
}

export function mondayOf(date: string) {
  const weekday = new Date(`${date}T12:00:00`).getDay();
  return shiftLocalDate(date, -((weekday + 6) % 7));
}

export function weekDates(monday: string) {
  return Array.from({ length: 7 }, (_, index) => shiftLocalDate(monday, index));
}

export function dayPoints(items: Pick<PlanItem, 'day_of_week' | 'points'>[]) {
  const totals = Array<number>(7).fill(0);
  for (const { day_of_week, points } of items) totals[day_of_week] += Number(points);
  return totals;
}

export function copyWeekItems(items: PlanItem[], destinationId: string) {
  return items.map(({ id, meal_plan_id, ...item }) => ({
    ...item, meal_plan_id: destinationId, copied_from: id,
  }));
}

export function plannedRecipePortions(items: PlanItem[]) {
  const portions = new Map<string, number>();
  for (const item of items) {
    for (const row of item.diary_rows ?? [{ recipe_id: item.recipe_id, quantity: 1 }]) {
      if (!row.recipe_id) continue;
      portions.set(row.recipe_id, (portions.get(row.recipe_id) ?? 0) + Number(row.quantity));
    }
  }
  return portions;
}

export interface ShoppingItem {
  key: string;
  name: string;
  category: string;
  grams: number | null;
  incomplete: boolean;
}

export function shoppingItems(
  portions: ReadonlyMap<string, number>,
  servings: ReadonlyMap<string, number>,
  ingredients: ShoppingIngredient[],
) {
  const totals = new Map<string, ShoppingItem>();
  for (const ingredient of ingredients) {
    const { recipe_id, food_id, food, raw_text, weight_g } = ingredient;
    const planned = portions.get(recipe_id);
    const recipeServings = servings.get(recipe_id);
    if (!planned || !recipeServings || weight_g === 0) continue;
    const name = food?.name ?? (raw_text?.trim() || 'Okänd ingrediens');
    const key = food_id ?? `raw:${name.toLocaleLowerCase('sv-SE')}`;
    const grams = weight_g != null && weight_g > 0 ? weight_g * planned / recipeServings : null;
    const existing = totals.get(key);
    totals.set(key, {
      key,
      name,
      category: food?.category?.name ?? 'Övrigt',
      grams: grams == null && existing?.grams == null ? null : (existing?.grams ?? 0) + (grams ?? 0),
      incomplete: existing?.incomplete === true || grams == null,
    });
  }
  return [...totals.values()].sort((a, b) =>
    a.category.localeCompare(b.category, 'sv-SE') || a.name.localeCompare(b.name, 'sv-SE'));
}

export function shoppingCheckKey(item: ShoppingItem) {
  return JSON.stringify([item.key, item.grams == null ? null : Math.round(item.grams * 10), item.incomplete]);
}

/** Refresh mutable plan snapshots through the same SQL calculation used at activation/logging. */
export async function refreshPlanItem(itemId: string): Promise<PlanItem> {
  const { data, error } = await supabase.rpc('refresh_meal_plan_item', { p_item: itemId });
  if (error) throw error;
  if (!data) throw new Error('Planraden kunde inte läsas');
  return data as PlanItem;
}
