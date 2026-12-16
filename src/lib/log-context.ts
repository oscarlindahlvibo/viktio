import { shiftLocalDate, toLocalDate } from './dates';
import type { MealType, Recipe } from './types';

export const MEALS: Record<MealType, string> = {
  breakfast: 'Frukost',
  lunch: 'Lunch',
  dinner: 'Middag',
  snack: 'Mellanmål',
};

export interface LogContext {
  date: string;
  meal: MealType;
}

export function readLogDate(params: URLSearchParams) {
  const date = params.get('date');
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000-')) return null;
  const parsed = new Date(`${date}T12:00:00`);
  return toLocalDate(parsed) === date ? date : null;
}

function isMealType(value: string | null): value is MealType {
  return value !== null && Object.prototype.hasOwnProperty.call(MEALS, value);
}

function mealAtTime(date: Date): MealType {
  const hour = date.getHours();
  if (hour < 10) return 'breakfast';
  if (hour < 14) return 'lunch';
  if (hour < 18) return 'snack';
  return 'dinner';
}

export function readLogContext(params: URLSearchParams, now = new Date()): LogContext {
  const meal = params.get('meal');
  return {
    date: readLogDate(params) ?? toLocalDate(now),
    meal: isMealType(meal) ? meal : mealAtTime(now),
  };
}

export function withLogContext(href: string, context: LogContext) {
  const [pathAndQuery, hash] = href.split('#', 2);
  const [path, query] = pathAndQuery.split('?', 2);
  const params = new URLSearchParams(query);
  params.set('date', context.date);
  params.set('meal', context.meal);
  return `${path}?${params}${hash === undefined ? '' : `#${hash}`}`;
}

export function formatLogDate(date: string) {
  const weekday = new Intl.DateTimeFormat('sv-SE', { weekday: 'short' });
  const calendar = new Intl.DateTimeFormat('sv-SE', { day: 'numeric', month: 'short' });
  const parsed = new Date(`${date}T12:00:00`);
  const day = weekday.format(parsed).replace(/\.$/, '');
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} ${calendar.format(parsed).replace(/\.$/, '')}`;
}

export function formatDiaryDate(date: string, today = toLocalDate()) {
  if (date === today) return 'Idag';
  if (date === shiftLocalDate(today, -1)) return 'Igår';
  return formatLogDate(date);
}

export function formatLogContext({ date, meal }: LogContext) {
  return `${formatLogDate(date)} · ${MEALS[meal]}`;
}

type RecipeNutrition = Pick<Recipe,
  'servings' | 'total_points' | 'kcal_per_serving' | 'protein_per_serving' |
  'carbs_per_serving' | 'fat_per_serving' | 'fiber_per_serving'
>;

export function recipeLogAmounts(recipe: RecipeNutrition, portions: number) {
  return {
    quantity: portions,
    kcal: recipe.kcal_per_serving * portions,
    protein_g: recipe.protein_per_serving * portions,
    carbohydrate_g: recipe.carbs_per_serving * portions,
    fat_g: recipe.fat_per_serving * portions,
    fiber_g: recipe.fiber_per_serving * portions,
    points: recipe.total_points / Math.max(recipe.servings, 1) * portions,
  };
}

// getRandomValues is also available in WebViews without crypto.randomUUID.
export function createLogWriteId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
