import { z } from 'zod';

/** Source document contract. Ingredient weights describe the entire batch, never one serving. */
export const recipeIngredientSchema = z.object({
  name: z.string().trim().min(1),
  amount: z.number().finite().positive(),
  unit: z.literal('g'),
  weight_g: z.number().finite().positive().max(100_000),
  note: z.string().min(1).optional(),
}).strict().refine(i => i.amount === i.weight_g, 'Gram och mängd måste stämma överens');

export const recipeVariantSchema = z.object({
  servings: z.number().int().positive().max(100),
  yield_unit: z.enum(['portioner', 'bitar']),
  prep_time_min: z.number().int().nonnegative(),
  cook_time_min: z.number().int().nonnegative(),
  ingredients: z.array(recipeIngredientSchema).min(2),
  steps: z.array(z.string().trim().min(10)).min(4).max(8),
}).strict();

export const recipeDocumentSchema = z.object({
  schema_version: z.literal(1),
  nr: z.number().int().min(1).max(200),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(1),
  category: z.string().trim().min(1),
  meal_type: z.enum(['breakfast', 'lunch', 'dinner', 'snack', 'any']),
  serving_role: z.enum(['huvudratt', 'tillbehor', 'bakverk', 'frukost_mellanmal']),
  classic: recipeVariantSchema,
  lighter: recipeVariantSchema.extend({ summary: z.string().trim().min(15).max(600) }).strict().nullable(),
}).strict().superRefine((r, ctx) => {
  if (r.lighter && (r.classic.servings !== r.lighter.servings || r.classic.yield_unit !== r.lighter.yield_unit)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['lighter', 'servings'], message: 'Varianterna ska ge samma antal portioner eller bitar' });
  }
});
export type RecipeDocument = z.infer<typeof recipeDocumentSchema>;
export type RecipeVariant = z.infer<typeof recipeVariantSchema>;

/** Both variants use the fixed dish slug for the shared image. */
export function recipeImageUrl(dishSlug: string): string {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(dishSlug)) throw new Error('Ogiltig receptslug');
  return `https://supabase.viktio.vibogruppen.se/storage/v1/object/public/media/recipes/${dishSlug}.webp`;
}
