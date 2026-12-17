import { describe, expect, it } from 'vitest';
import { isLighterVariant, pointsPerPortion, preferredRecipes, variantComparison, type CatalogRecipe } from './recipe-variants';

function recipe(id: string, fields: Partial<CatalogRecipe> = {}): CatalogRecipe {
  return {
    id,
    name: id,
    servings: 4,
    total_points: 56,
    ...fields,
  } as CatalogRecipe;
}

const classic = recipe('classic', { variant_kind: 'classic' });
const lighter = recipe('lighter', { variant_kind: 'lighter', variant_of: classic.id, servings: 2, total_points: 18 });

describe('receptvarianter', () => {
  it('visar en lättare variant per rätt oavsett radordning', () => {
    const expected = [{ recipe: lighter, classic }];
    expect(preferredRecipes([classic, lighter])).toEqual(expected);
    expect(preferredRecipes([lighter, classic])).toEqual(expected);
  });

  it('visar klassiska och äldre recept när en lättare variant saknas', () => {
    const legacy = recipe('legacy');
    const orphan = recipe('orphan', { variant_kind: 'lighter', variant_of: 'missing' });
    expect(preferredRecipes([classic, legacy, orphan])).toEqual([
      { recipe: classic }, { recipe: legacy }, { recipe: orphan },
    ]);
  });

  it('kräver att varianten pekar på rätt recept och har rätt typ', () => {
    expect(isLighterVariant(lighter, classic)).toBe(true);
    expect(isLighterVariant(lighter, recipe('another'))).toBe(false);
    expect(isLighterVariant(recipe('wrong-kind', { variant_kind: 'classic', variant_of: classic.id }), classic)).toBe(false);
  });

  it('jämför poäng per portion med respektive recepts portionsantal', () => {
    expect(variantComparison(classic, lighter)).toBe('Klassisk 14 poäng, lättare 9 poäng per portion');
    expect(variantComparison(classic, { ...lighter, total_points: 19 }))
      .toBe('Klassisk 14 poäng, lättare 9,5 poäng per portion');
  });

  it('behåller noll poäng och utelämnar en jämförelse med ogiltigt underlag', () => {
    expect(pointsPerPortion({ total_points: 0, servings: 4 })).toBe(0);
    expect(variantComparison(classic, { ...lighter, servings: 0 })).toBeNull();
    expect(variantComparison(classic, { ...lighter, total_points: NaN })).toBeNull();
  });
});
