import type { SimulationFood } from './simulate-engine.mjs';
export interface CalibrationDay {
  name: string;
  kcal: number;
  points: number;
  budget: number;
  percent: number;
  rows: { meal: string; food: SimulationFood; grams: number }[];
}
export const DAY_TEMPLATES: Record<string, [string, string, number][]>;
export function calibrationDays(foods: SimulationFood[]): CalibrationDay[];
