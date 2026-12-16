import { supabase } from './supabase/client';
import { calculatePointsFromNutrition, getPointEngineConfig } from './points';
import { getRecipePointsForUser } from './api';
import { recipeLogAmounts, type LogContext } from './log-context';
import type { Food, FoodLogEntry, FoodNutrition, FoodSearchResult, MealType, PointEngineConfig, Recipe } from './types';

const nutrientKeys = [
  'kcal', 'protein_g', 'carbohydrate_g', 'sugar_g', 'fat_g',
  'saturated_fat_g', 'fiber_g', 'sodium_mg',
] as const;

export type LogNutrition = Pick<FoodNutrition, 'per_amount' | 'unit' | 'food_category' | 'food_name' | 'added_sugar_g'> & Partial<Pick<FoodNutrition, 'salt_g'>> & {
  [Key in typeof nutrientKeys[number]]: number | null;
};

export type LogFood = Omit<FoodSearchResult, 'nutrition' | 'kcal' | 'protein_g' |
  'points_per_100g' | 'points_per_serving'> & {
  nutrition?: LogNutrition;
  kcal: number | null;
  protein_g: number | null;
  points_per_100g: number | null;
  serving_size_g?: number | null;
  manual_points?: number | null;
};

type FoodMetadata = Pick<LogFood, 'id' | 'name' | 'brand' | 'image_url' | 'package_size' |
  'barcode' | 'zero_point' | 'status' | 'serving_size_g' | 'serving_description' | 'manual_points' |
  'source' | 'source_version' | 'source_fetched_at' | 'category_slug'>;

export function mapLocalFood(food: FoodMetadata & { nutrition?: LogNutrition[] | LogNutrition | null }, config?: PointEngineConfig): LogFood {
  const { nutrition: embedded, ...metadata } = food;
  const selected = Array.isArray(embedded) ? embedded.find(n => n.per_amount === 100 && n.unit === 'g') ?? embedded[0] : embedded;
  const nutrition = selected ? { ...selected, food_name: selected.food_name ?? food.name, food_category: selected.food_category ?? food.category_slug } : undefined;
  const amounts = foodLogAmounts(nutrition ?? null, 100);
  return {
    ...metadata,
    nutrition,
    kcal: amounts.kcal,
    protein_g: amounts.protein_g,
    points_per_100g: foodLogPoints(nutrition ?? null, 100, food.zero_point, food.manual_points ?? null, config),
  };
}

export function mapExternalFood(food: LogNutrition & Pick<LogFood,
  'name' | 'brand' | 'image_url' | 'package_size' | 'barcode' | 'serving_description' |
  'source' | 'source_version' | 'source_fetched_at' | 'serving_size_g'
> & Partial<LogFood>, config?: PointEngineConfig): LogFood {
  if (food.id && !food.id.startsWith('off_')) return mapLocalFood(food as FoodMetadata & { nutrition?: LogNutrition }, config);
  const { name, brand, image_url, package_size, barcode, serving_description } = food;
  const nutrition = {
    kcal: food.kcal, protein_g: food.protein_g, carbohydrate_g: food.carbohydrate_g,
    sugar_g: food.sugar_g, fat_g: food.fat_g, saturated_fat_g: food.saturated_fat_g,
    fiber_g: food.fiber_g, sodium_mg: food.sodium_mg, per_amount: food.per_amount ?? 100, unit: food.unit ?? 'g',
    added_sugar_g: food.added_sugar_g, food_name: name, salt_g: food.salt_g,
  };
  return mapLocalFood({
    id: `off_${barcode || name}`, name, brand, image_url, package_size, barcode, serving_description,
    zero_point: false, status: 'imported', nutrition, serving_size_g: food.serving_size_g,
    source: food.source ?? 'openfoodfacts', source_version: food.source_version, source_fetched_at: food.source_fetched_at,
  }, config);
}

export function portionGrams(food: { serving_size_g?: number | null; serving_description?: string | null }) {
  if (food.serving_size_g && food.serving_size_g > 0) return food.serving_size_g;
  const grams = food.serving_description?.match(/(\d+(?:[.,]\d+)?)\s*g\b/i);
  return Number(grams?.[1].replace(',', '.')) || 100;
}

export function foodLogAmounts(nutrition: LogNutrition | null, weight: number) {
  const scale = weight / (nutrition?.per_amount || 100);
  const read = (key: typeof nutrientKeys[number]) =>
    nutrition?.[key] == null ? null : nutrition[key] * scale;
  return {
    kcal: read('kcal'),
    protein_g: read('protein_g'),
    carbohydrate_g: read('carbohydrate_g'),
    fat_g: read('fat_g'),
    fiber_g: read('fiber_g'),
  };
}

export function foodLogPoints(
  nutrition: LogNutrition | null,
  weight: number,
  zeroPoint: boolean,
  manualPoints: number | null,
  config?: PointEngineConfig,
) {
  if (nutrition?.kcal == null || !Number.isFinite(nutrition.kcal) || !(nutrition.per_amount > 0)) return null;
  if ((config ?? getPointEngineConfig()).version === 'v1' && manualPoints != null && manualPoints >= 0 && !zeroPoint) return manualPoints * weight / 100;
  const values = Object.fromEntries(nutrientKeys.map((key) => [key, nutrition[key] ?? 0])) as Pick<FoodNutrition, typeof nutrientKeys[number]>;
  return calculatePointsFromNutrition(
    { ...nutrition, ...values, id: '', food_id: '', salt_g: nutrition.salt_g ?? null, per_amount: nutrition.per_amount, unit: nutrition.unit },
    weight, zeroPoint, null, config,
  );
}

export function nutrientLabel(value: number | null | undefined, suffix: string) {
  return value == null ? '–' : [Math.round(value), suffix].filter((part) => part !== '').join(' ');
}

export function scaleLogEntry(entry: FoodLogEntry, amount: number, unit: string, gramsPerPortion: number) {
  const weight = entry.recipe_id ? null : unit === 'g' || unit === 'ml' ? amount : amount * gramsPerPortion;
  const originalQuantity = Number(entry.quantity) || 1;
  const originalWeight = entry.weight_g
    || originalQuantity * (entry.unit === 'g' || entry.unit === 'ml' ? 1 : gramsPerPortion);
  const scale = weight == null ? amount / originalQuantity : weight / originalWeight;
  return {
    quantity: amount,
    unit,
    weight_g: weight,
    kcal: entry.kcal * scale,
    protein_g: entry.protein_g * scale,
    carbohydrate_g: entry.carbohydrate_g * scale,
    fat_g: entry.fat_g * scale,
    fiber_g: entry.fiber_g * scale,
    points: entry.points * scale,
  };
}

type FavoriteKey = 'food_id' | 'recipe_id' | 'saved_meal_id';
export type FoodFavoriteTarget = { column: FavoriteKey; id: string };
type NamedItem = { name: string };
export type FoodFavorite = Record<FavoriteKey, string | null> & {
  created_at: string;
  food: NamedItem | null;
  recipe: NamedItem | null;
  saved_meal: NamedItem | null;
};
export type RecentFood = FoodLogEntry;

export async function getFoodFavorites(userId: string): Promise<FoodFavorite[] | null> {
  const { data, error } = await supabase.from('food_favorites')
    .select('food_id, recipe_id, saved_meal_id, created_at, food:foods(name), recipe:recipes(name), saved_meal:saved_meals(name)')
    .eq('user_id', userId).order('created_at', { ascending: false });
  return error ? null : (data ?? []) as unknown as FoodFavorite[];
}

export async function writeFoodFavorite(userId: string, target: FoodFavoriteTarget, selected: boolean) {
  const table = supabase.from('food_favorites');
  const { error } = selected
    ? await table.insert({ user_id: userId, [target.column]: target.id })
    : await table.delete().eq('user_id', userId).eq(target.column, target.id);
  if (error && !(selected && error.code === '23505')) throw error;
}

export async function getRecentFoods(limit: number): Promise<RecentFood[] | null> {
  const { data, error } = await supabase.rpc('recent_foods', { p_limit: limit });
  return error || !Array.isArray(data) ? null : data as RecentFood[];
}

type SearchFoodMatch = Pick<FoodMetadata, 'id' | 'serving_size_g' | 'serving_description'>;

export async function searchFoodMatches(query: string, limit: number): Promise<SearchFoodMatch[] | null> {
  const { data, error } = await supabase.rpc('search_foods', { p_query: query, p_limit: limit });
  if (error || !Array.isArray(data)) return null;
  const matches = data.map((row) => ({
    id: row?.id,
    serving_size_g: row?.serving_size_g,
    serving_description: row?.serving_description,
  }));
  return matches.every(({ id }) => typeof id === 'string') ? matches : null;
}

type LogInsert = Omit<FoodLogEntry, 'id' | 'created_at'>;
type LogValues = Pick<LogInsert, 'food_id' | 'recipe_id' | 'saved_meal_id' | 'name' | 'quantity' | 'unit' |
  'weight_g' | 'points' | 'kcal' | 'protein_g'> & Partial<Pick<LogInsert, 'carbohydrate_g' | 'fat_g' |
  'fiber_g' | 'engine_version_id' | 'nutrition_snapshot'>>;

export async function addQuickFood(
  userId: string,
  target: FoodFavoriteTarget,
  context: LogContext,
  config?: PointEngineConfig,
  engineVersionId?: string | null,
  recent?: RecentFood,
): Promise<string[]> {
  let values: LogValues[];
  if (target.column === 'saved_meal_id') {
    const { data, error } = await supabase.from('saved_meal_items')
      .select('food_id, recipe_id, saved_meal_id, name, quantity, unit, weight_g, points, kcal, protein_g')
      .eq('saved_meal_id', target.id);
    if (error) throw new Error('Kunde inte läsa den sparade måltiden');
    if (!data?.length) throw new Error('Måltiden har inga matvaror än');
    values = data;
  } else {
    const previous = recent ? { data: recent, error: null } : await supabase.from('food_log')
      .select('*').eq('user_id', userId).eq(target.column, target.id)
      .order('logged_at', { ascending: false }).order('created_at', { ascending: false })
      .order('id', { ascending: false }).limit(1).maybeSingle();
    if (previous.error) throw previous.error;

    if (previous.data) {
      const { id, user_id, created_at, logged_at, meal_type, ...entry } = previous.data as FoodLogEntry;
      if (entry.nutrition_snapshot?.kcal === null) throw new Error('Varans energivärde är okänt');
      values = [{ ...entry, saved_meal_id: null }];
    } else if (target.column === 'recipe_id') {
      const { data, error } = await supabase.from('recipes').select('*').eq('id', target.id).single();
      if (error || !data) throw new Error('Kunde inte läsa receptet');
      const personal = await getRecipePointsForUser(target.id);
      if (personal.total_points == null || personal.kcal_per_serving == null) throw new Error('Ofullständigt recept');
      const recipe = { ...data, ...personal } as Recipe;
      values = [{ recipe_id: recipe.id, food_id: null, saved_meal_id: null, name: recipe.name,
        unit: 'portioner', weight_g: null, engine_version_id: recipe.engine_version_id ?? engineVersionId,
        ...recipeLogAmounts(recipe, 1) }];
    } else {
      const [foodResult, nutritionResult] = await Promise.all([
        supabase.from('foods').select('id, name, zero_point, manual_points, serving_size_g, serving_description').eq('id', target.id).single(),
        supabase.from('food_nutrition').select('*').eq('food_id', target.id)
          .order('created_at', { ascending: false }).limit(1).maybeSingle(),
      ]);
      if (foodResult.error || nutritionResult.error) throw new Error('Kunde inte läsa varan');
      const food = foodResult.data as Food;
      const nutrition = nutritionResult.data as LogNutrition | null;
      const weight = portionGrams(food);
      const points = foodLogPoints(nutrition, weight, food.zero_point, food.manual_points, config);
      const amounts = foodLogAmounts(nutrition, weight);
      if (points == null || amounts.kcal == null) throw new Error('Varans energivärde är okänt');
      values = [{ food_id: food.id, recipe_id: null, saved_meal_id: null, name: food.name,
        quantity: 1, unit: 'serving', weight_g: weight, points, kcal: amounts.kcal, protein_g: amounts.protein_g ?? 0,
        carbohydrate_g: amounts.carbohydrate_g ?? 0, fat_g: amounts.fat_g ?? 0, fiber_g: amounts.fiber_g ?? 0,
        nutrition_snapshot: nutrition, engine_version_id: engineVersionId }];
    }
  }

  const { data, error } = await supabase.from('food_log').insert(values.map((entry) => ({
    ...entry,
    user_id: userId,
    meal_type: context.meal,
    logged_at: context.date,
  }))).select('id');
  if (error) throw error;
  return (data ?? []).map(({ id }) => id);
}

export async function deleteFoodLogRows(userId: string, ids: string[]) {
  if (!ids.length) return;
  const { error } = await supabase.from('food_log').delete().eq('user_id', userId).in('id', ids);
  if (error) throw error;
}

export async function getLoggedMeals(userId: string, date: string): Promise<MealType[]> {
  const { data, error } = await supabase.from('food_log').select('meal_type')
    .eq('user_id', userId).eq('logged_at', date);
  return error ? [] : [...new Set((data ?? []).map(({ meal_type }) => meal_type as MealType))];
}

export async function canCopyFoodLog(userId: string) {
  const { error } = await supabase.from('food_log_copy_requests')
    .select('source_log_id', { head: true }).eq('user_id', userId).limit(1);
  return !error;
}

export function isFoodLogFeatureMissing(error: { code?: string }) {
  return ['PGRST202', '42883'].includes(error.code ?? '');
}

type CopyRequest = { source_log_id: string; xmin: string };
const COPY_RETRY_WINDOW_MS = 10_000;

async function copyRequests(userId: string, date: string): Promise<CopyRequest[] | null> {
  const { data, error, count } = await supabase.from('food_log_copy_requests')
    .select('source_log_id, xmin', { count: 'exact' }).eq('user_id', userId).eq('target_date', date);
  return error || !data || count !== data.length ? null : data;
}

export async function copyFoodLog(userId: string, from: string, to: string, meal?: MealType) {
  const started = performance.now();
  const before = await copyRequests(userId, to);
  const { data, error } = await supabase.rpc('copy_food_log', {
    p_from: from, p_to: to, p_meal: meal ?? null,
  });
  if (error) {
    if (isFoodLogFeatureMissing(error)) return null;
    throw error;
  }
  if (typeof data !== 'number' || !Number.isInteger(data) || data < 0) {
    throw new Error('Kunde inte läsa resultatet av kopieringen');
  }

  const result = { count: data, ids: [] as string[] };
  if (!data || !before) return result;
  const after = await copyRequests(userId, to);
  // The RPC inserts both the request records and diary rows in the same transaction.
  // Within its retry window another copy cannot overwrite the same request records.
  if (!after || performance.now() - started >= COPY_RETRY_WINDOW_MS) return result;
  const previous = new Map(before.map((request) => [request.source_log_id, request.xmin]));
  const changed = after.filter((request) => previous.get(request.source_log_id) !== request.xmin);
  const transactions = new Set(changed.map((request) => request.xmin));
  if (changed.length !== data || transactions.size !== 1) return result;
  const transaction = changed[0].xmin;
  if (!/^\d+$/.test(transaction)) return result;

  let rows = supabase.from('food_log').select('id').eq('user_id', userId)
    .eq('logged_at', to).eq('xmin', transaction);
  if (meal) rows = rows.eq('meal_type', meal);
  const { data: inserted, error: readError } = await rows;
  if (!readError && inserted?.length === data) result.ids = inserted.map(({ id }) => id);
  return result;
}
