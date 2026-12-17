import { formatPoints } from '@/lib/points';
import type { Recipe } from '@/lib/types';

export type CatalogRecipe = Recipe & {
  slug?: string | null;
  variant_of?: string | null;
  variant_kind?: 'classic' | 'lighter' | null;
  lighter_summary?: string | null;
  steps?: string[] | null;
  category?: string | null;
  unmatched_count?: number | null;
};

export function isLighterVariant(candidate: CatalogRecipe, classic: CatalogRecipe) {
  return classic.variant_kind !== 'lighter'
    && candidate.variant_kind === 'lighter'
    && candidate.id !== classic.id
    && candidate.variant_of === classic.id;
}

export function preferredRecipes(recipes: CatalogRecipe[]) {
  const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const lighterByClassic = new Map<string, CatalogRecipe>();
  const pairedLighterIds = new Set<string>();

  for (const recipe of recipes) {
    const classic = recipe.variant_of ? byId.get(recipe.variant_of) : undefined;
    if (classic && isLighterVariant(recipe, classic)) {
      if (!lighterByClassic.has(classic.id)) lighterByClassic.set(classic.id, recipe);
      pairedLighterIds.add(recipe.id);
    }
  }

  return recipes.filter((recipe) => !pairedLighterIds.has(recipe.id)).map((recipe) => ({
    recipe: lighterByClassic.get(recipe.id) ?? recipe,
    classic: lighterByClassic.has(recipe.id) ? recipe : undefined,
  }));
}

export function pointsPerPortion(recipe: Pick<CatalogRecipe, 'total_points' | 'servings'>) {
  if (!Number.isFinite(recipe.total_points) || !Number.isFinite(recipe.servings) || recipe.servings <= 0) return null;
  return recipe.total_points / recipe.servings;
}

export function variantComparison(classic: CatalogRecipe, lighter: CatalogRecipe) {
  const classicPoints = pointsPerPortion(classic);
  const lighterPoints = pointsPerPortion(lighter);
  if (classicPoints === null || lighterPoints === null) return null;
  return `Klassisk ${formatPoints(classicPoints).replace('.', ',')} poäng, lättare ${formatPoints(lighterPoints).replace('.', ',')} poäng per portion`;
}
