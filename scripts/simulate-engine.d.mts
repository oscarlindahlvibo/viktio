import type { FoodNutrition } from '../src/lib/types';
import type { EngineDb } from './engine-db.mjs';
export interface SimulationFood {
  name: string;
  category?: string;
  golden?: boolean;
  zero_point?: boolean;
  manual_points?: number | null;
  nutrition: Omit<FoodNutrition, 'id' | 'food_id'> & Partial<Pick<FoodNutrition, 'id' | 'food_id'>>;
  v1: number | null;
  v2: number | null;
  rawV2: number | null;
  range?: number[];
}
export interface Simulation { foods: SimulationFood[]; recipes: Record<string, any>[] }
export function simulate(db: EngineDb, dump?: unknown): Promise<Simulation>;
export function markdown(result: Simulation): string;
