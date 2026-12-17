import type { RecipeDocument, RecipeVariant } from '../../src/lib/recipes';
export const BASE: string;
export const fields: Record<string, string>;
export function readCorpus(): Promise<RecipeDocument[]>;
export interface IngredientMatch { food_id: string | null; weight_g: number; confidence: string; amount?: number; unit?: string }
export interface VariantResult {
 per_serving: Record<'kcal'|'protein_g'|'fat_g'|'carbohydrate_g'|'fiber_g'|'points', number|null>;
 unmatched_count: number;
 lines: {raw_text:string;points:number|null;food_id:string|null;weight_g:number;confidence:string}[];
}
export function aggregate(variant: RecipeVariant, matches: Record<string,IngredientMatch>, foodById: Map<string,any>, points: any): VariantResult;
export function compute(options?: {live?:boolean}): Promise<unknown[]>;
