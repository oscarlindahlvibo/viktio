import { ageOnLocalDate } from '@/lib/safety';
import type { Profile, UserGoal } from '@/lib/types';

export type TrackingMode = 'points' | 'carbs' | 'calories';
export type FastingMode = 'none' | '16:8' | '14:10' | '5:2';
export type SafetyFlags = { pregnant: boolean; breastfeeding: boolean; type1_diabetes: boolean; eating_disorder: boolean };
export type DietProfile = Pick<Profile, 'date_of_birth'> & { nutrition_safety?: SafetyFlags | null; points_paused?: boolean };
export interface DietSettings {
  tracking_mode: TrackingMode;
  carb_level: 'strict' | 'moderate' | 'light';
  macro_profile: 'balanced' | 'high_protein';
  fasting_mode: FastingMode;
  fasting_window_start: string;
  fasting_days: number[];
}
export const DEFAULT_DIET: DietSettings = { tracking_mode: 'points', carb_level: 'moderate', macro_profile: 'balanced', fasting_mode: 'none', fasting_window_start: '10:00', fasting_days: [1, 4] };
export const CARB_TARGETS = { strict: 20, moderate: 50, light: 100 };
export const SAFETY_TEXT = 'Fasta och strikt lågkolhydratkost är inte valbara vid graviditet, amning, typ 1-diabetes, ätstörning eller ålder under 18 år. Vid pausade viktmål är de också pausade. Prata med vården om ett lämpligt upplägg.';
export const SAFETY_LABELS: Record<keyof SafetyFlags, string> = { pregnant: 'Graviditet', breastfeeding: 'Amning', type1_diabetes: 'Typ 1-diabetes', eating_disorder: 'Ätstörning' };
export function dietSettings(goal: UserGoal | Partial<DietSettings> | null | undefined): DietSettings {
  const raw = goal as Partial<DietSettings> | null;
  return {
    tracking_mode: raw?.tracking_mode ?? DEFAULT_DIET.tracking_mode,
    carb_level: raw?.carb_level ?? DEFAULT_DIET.carb_level,
    macro_profile: raw?.macro_profile ?? DEFAULT_DIET.macro_profile,
    fasting_mode: raw?.fasting_mode ?? DEFAULT_DIET.fasting_mode,
    fasting_window_start: raw?.fasting_window_start ?? DEFAULT_DIET.fasting_window_start,
    fasting_days: raw?.fasting_days ?? [...DEFAULT_DIET.fasting_days],
  };
}
export function restrictiveAllowed(profile: DietProfile | null, now = new Date()) {
  const age = ageOnLocalDate(profile?.date_of_birth, now);
  const flags = profile?.nutrition_safety;
  return age !== null && age >= 18 && profile?.points_paused === false && !!flags
    && (Object.keys(SAFETY_LABELS) as (keyof SafetyFlags)[]).every((key) => flags[key] === false);
}
export function effectiveDiet(settings: DietSettings, profile: DietProfile | null, now = new Date()): DietSettings {
  if (restrictiveAllowed(profile, now)) return settings;
  return { ...settings, fasting_mode: 'none', carb_level: settings.carb_level === 'strict' ? 'moderate' : settings.carb_level };
}
export function validFastingDays(days: number[]) {
  return days.length === 2 && days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    && days[0] !== days[1] && ![1, 6].includes(Math.abs(days[0] - days[1]));
}
export function fastingStatus(settings: DietSettings, now: Date) {
  if (settings.fasting_mode === 'none') return null;
  if (settings.fasting_mode === '5:2') {
    if (!validFastingDays(settings.fasting_days)) return null;
    const lowEnergyDay = settings.fasting_days.includes(now.getDay());
    const next = new Date(now); next.setHours(0, 0, 0, 0);
    do { next.setDate(next.getDate() + 1); } while (settings.fasting_days.includes(next.getDay()) === lowEnergyDay);
    return { eating: true, lowEnergyDay, nextChange: next, label: lowEnergyDay ? '5:2 · lågenergidag' : '5:2 · vanlig matdag' };
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d(:00)?$/.test(settings.fasting_window_start)) return null;
  const [hours, minutes] = settings.fasting_window_start.split(':').map(Number);
  const start = new Date(now); start.setHours(hours, minutes, 0, 0);
  if (start > now) start.setDate(start.getDate() - 1);
  const end = new Date(start); end.setHours(end.getHours() + (settings.fasting_mode === '16:8' ? 8 : 10));
  const eating = now < end;
  const next = new Date(start); next.setDate(next.getDate() + 1);
  return { eating, lowEnergyDay: false, nextChange: eating ? end : next, label: eating ? 'Ätfönster öppet' : 'Fasta pågår' };
}
// All energy and baseline protein values come from the existing profile goals.
// 5:2 reference values are shown separately; they never replace the app's 1500 kcal safety floor.
export function dailyTargets(goal: UserGoal | null, settings: DietSettings) {
  const kcal = goal?.calorie_target ?? null;
  const baseline = goal?.protein_target_g ?? null;
  const protein = kcal && baseline ? settings.tracking_mode === 'calories' && settings.macro_profile === 'high_protein'
    ? Math.min(kcal * 0.35 / 4, Math.max(baseline, kcal * 0.30 / 4)) : Math.min(baseline, kcal * 0.35 / 4) : null;
  const carbs = settings.tracking_mode === 'carbs' ? CARB_TARGETS[settings.carb_level]
    : kcal && protein ? Math.round((kcal - protein * 4 - kcal * 0.30) / 4) : null;
  const fat = kcal && protein && carbs !== null ? Math.max(0, Math.round((kcal - protein * 4 - carbs * 4) / 9)) : null;
  return { points: goal?.daily_points_budget ?? null, kcal, protein: protein === null ? null : Math.round(protein), carbs, fat };
}
export function trackingSummary(settings: DietSettings, targets: ReturnType<typeof dailyTargets>, totals: { points: number; carbs: number; kcal: number }) {
  const key = settings.tracking_mode === 'points' ? 'points' : settings.tracking_mode === 'carbs' ? 'carbs' : 'kcal';
  const budget = targets[key];
  const used = totals[key];
  return { used, budget, remaining: budget === null ? null : Math.max(budget - used, 0), over: budget === null ? null : Math.max(used - budget, 0), unit: key === 'points' ? 'poäng' : key === 'carbs' ? 'g kolhydrater' : 'kcal' };
}
export function recipeSuitability(recipe: { carbs_per_serving?: number | null; protein_per_serving?: number | null; unmatched_count?: number | null }, settings: DietSettings) {
  const known = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  const complete = !recipe.unmatched_count;
  const lchf = complete && known(recipe.carbs_per_serving) && recipe.carbs_per_serving <= 10;
  const highProtein = complete && known(recipe.protein_per_serving) && recipe.protein_per_serving >= 30;
  const fits = settings.tracking_mode === 'carbs' ? complete && known(recipe.carbs_per_serving) && recipe.carbs_per_serving <= CARB_TARGETS[settings.carb_level] / 3
    : settings.tracking_mode === 'calories' && settings.macro_profile === 'high_protein' ? highProtein : true;
  return { lchf, highProtein, fits };
}

export function windowTimes(settings: DietSettings) {
  if (!['16:8', '14:10'].includes(settings.fasting_mode) || !/^([01]\d|2[0-3]):[0-5]\d(:00)?$/.test(settings.fasting_window_start)) return null;
  const [hours, minutes] = settings.fasting_window_start.split(':').map(Number);
  const endHours = (hours + (settings.fasting_mode === '16:8' ? 8 : 10)) % 24;
  return `${settings.fasting_window_start.slice(0, 5)}–${String(endHours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}
export function fastingReferenceKcal(sex: Profile['sex']) {
  return sex === 'female' ? 500 : sex === 'male' ? 600 : null;
}
