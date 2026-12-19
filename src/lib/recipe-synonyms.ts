const synonyms: Record<string, string[]> = {
  kottfarssas: ['bolognese'],
  bolognese: ['kottfarssas'],
  biff: ['entrecote', 'ryggbiff', 'lovbiff'],
  kyckling: ['larfile'],
  vego: ['vegetar', 'vegan'],
  pasta: ['spaghetti', 'makaron', 'penne', 'tagliatelle', 'tortellini'],
};

type SearchRecipe = {
  name: string;
  tags?: string[] | null;
  category?: string | null;
  recipe_ingredients?: { raw_text: string | null }[];
};

function normalize(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

export function recipeSearch(query: string) {
  const words = normalize(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean)
    .map(word => [word, ...(Object.prototype.hasOwnProperty.call(synonyms, word) ? synonyms[word] : [])]);
  return (recipe: SearchRecipe, classic?: SearchRecipe) => {
    if (!words.length) return 0;
    const variants = classic ? [recipe, classic] : [recipe];
    const title = normalize(variants.map(v => v.name).join(' '));
    const details = normalize(variants.flatMap(v => [
      v.category, ...(v.tags ?? []), ...(v.recipe_ingredients ?? []).map(i => i.raw_text),
    ]).join(' '));
    let rank = 0;
    for (const alternatives of words) {
      const match = alternatives.findIndex(word => title.includes(word));
      if (match >= 0) rank += words.length + (match === 0 ? 2 : 1);
      else if (!alternatives.some(word => details.includes(word))) return -1;
    }
    return rank;
  };
}
