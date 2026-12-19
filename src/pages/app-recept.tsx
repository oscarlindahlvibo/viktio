import { recipeSearch } from '@/lib/recipe-synonyms';
import { useDiet } from '@/components/diet/use-diet';
import { recipeSuitability } from '@/lib/diet';
import { usePointsPause } from '@/components/safety/use-points-pause';
import { FavoriteButton, useFoodFavorites } from '@/components/food/favorites';

import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase/client';
import { RecipeImage } from '@/components/recipe/recipe-image';
import { pointsPerPortion, preferredRecipes, type CatalogRecipe } from '@/components/recipe/recipe-variants';
import { formatPoints } from '@/lib/points';
import { Search, Link2, Clock, Plus, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Link, useRouter, useSearchParams } from '@/lib/navigation';
import { readLogContext, withLogContext } from '@/lib/log-context';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { callFunction } from '@/lib/api';

const FILTERS = [
  { key: 'all', label: 'Alla' },
  { key: 'husman', label: 'Husman' },
  { key: 'vardag', label: 'Vardag' },
  { key: 'fisk', label: 'Fisk' },
  { key: 'vegetariskt', label: 'Vegetariskt' },
  { key: 'soppa', label: 'Soppa' },
  { key: 'sallad', label: 'Sallad' },
  { key: 'frukost', label: 'Frukost & gröt' },
  { key: 'buffe', label: 'Buffé & smått' },
  { key: 'mellanmal', label: 'Mellanmål' },
  { key: 'bakat', label: 'Bakat & dessert' },
];

/** Meals first, then breakfast, buffet dishes, snacks and baking, so one cookie never outranks a dinner. */
function mealRank(recipe: CatalogRecipe, classic?: CatalogRecipe) {
  const category = recipe.category ?? classic?.category;
  if (category === 'bakat') return 4;
  if (category === 'mellanmal') return 3;
  if (category === 'buffe') return 2;
  if (category === 'frukost') return 1;
  if (category) return 0;
  return recipe.meal_type === 'snack' ? 3 : recipe.meal_type === 'breakfast' ? 1 : 0;
}

const SORTS = [
  { key: 'points_asc', label: 'Lägst poäng' },
  { key: 'protein_desc', label: 'Högst protein' },
  { key: 'time_asc', label: 'Kortast tid' },
  { key: 'name_asc', label: 'A–Ö' },
];

export default function RecipesPage() {
  const { pointsPaused } = usePointsPause();
  const { settings: diet } = useDiet();
  const [dietFilter, setDietFilter] = useState('all');
  const favorites = useFoodFavorites();
  const { push: navigate } = useRouter();
  const context = readLogContext(useSearchParams());
  const [recipes, setRecipes] = useState<CatalogRecipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [activeSort, setActiveSort] = useState('points_asc');
  const [showImport, setShowImport] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importing, setImporting] = useState(false);
  const [importMode, setImportMode] = useState<'url' | 'search'>('search');
  const [searchResults, setSearchResults] = useState<{ name: string; url: string; source: string }[]>([]);
  const [recipeSearching, setRecipeSearching] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      const rows: CatalogRecipe[] = [];
      const size = 250;
      for (;;) {
        const { data, error } = await supabase.from('recipes')
          .select('*, recipe_ingredients(raw_text)')
          .neq('visibility', 'hidden')
          .order('created_at', { ascending: false })
          .order('id')
          .range(rows.length, rows.length + size - 1);
        if (!active) return;
        if (error) throw error;
        rows.push(...data as CatalogRecipe[]);
        if (data.length < size) break;
      }
      setRecipes(rows);
      setLoadError(false);
      setLoading(false);
    }
    void loadCatalog().catch(() => {
      if (active) {
        setLoadError(true);
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, []);

  const catalog = useMemo(() => preferredRecipes(recipes), [recipes]);
  const sort = pointsPaused && activeSort === 'points_asc' ? 'name_asc' : activeSort;
  const filtered = useMemo(() => {
    const score = recipeSearch(query);
    const ranks = new Map(catalog.map(({ recipe, classic }) => [recipe.id, score(recipe, classic)]));
    const result = catalog.filter(({ recipe, classic }) => (
      (dietFilter === 'all' || (dietFilter === 'fits' ? recipeSuitability(recipe, diet).fits : dietFilter === 'lchf' ? recipeSuitability(recipe, diet).lchf : recipeSuitability(recipe, diet).highProtein))
      && (activeFilter === 'all' || (recipe.category ?? classic?.category) === activeFilter)
      && ranks.get(recipe.id)! >= 0
    ));

    result.sort(({ recipe: a, classic: ac }, { recipe: b, classic: bc }) => {
      const relevance = ranks.get(b.id)! - ranks.get(a.id)!;
      if (relevance) return relevance;
      const byMeal = sort === 'name_asc' ? 0 : mealRank(a, ac) - mealRank(b, bc);
      if (byMeal) return byMeal;
      switch (sort) {
        case 'points_asc':
          return (pointsPerPortion(a) ?? Infinity) - (pointsPerPortion(b) ?? Infinity)
            || a.name.localeCompare(b.name, 'sv');
        case 'protein_desc':
          return b.protein_per_serving - a.protein_per_serving;
        case 'time_asc':
          return ((a.prep_time_min ?? 0) + (a.cook_time_min ?? 0)) - ((b.prep_time_min ?? 0) + (b.cook_time_min ?? 0));
        default:
          return a.name.localeCompare(b.name, 'sv');
      }
    });
    return result;
  }, [catalog, query, activeFilter, sort, dietFilter, diet.tracking_mode, diet.carb_level, diet.macro_profile]);

  const handleImport = async (url: string) => {
    setImporting(true);
    try {
      const data = await callFunction<{ id: string; name: string }>('import-recipe', { url });
      toast.success('Recept importerat');
      setShowImport(false);
      setImportUrl('');
      setSearchResults([]);
      navigate(withLogContext(`/app/recept/${data.id}`, context));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Kunde inte importera recept');
    } finally {
      setImporting(false);
    }
  };

  const handleRecipeSearch = async () => {
    if (!importUrl || importUrl.length < 2) return;
    setRecipeSearching(true);
    setSearchResults([]);
    try {
      const data = await callFunction<{ searchResults?: typeof searchResults }>('import-recipe', { query: importUrl });
      setSearchResults(data.searchResults || []);
      if ((data.searchResults || []).length === 0) {
        toast.info('Inga recept hittades. Prova ett annat sökord.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Kunde inte söka recept');
    } finally {
      setRecipeSearching(false);
    }
  };

  return (
    <Sheet open={showImport} onOpenChange={(open) => {
      if (!importing) {
        setShowImport(open);
        if (!open) setSearchResults([]);
      }
    }}>
      <div className="px-4 py-6 md:px-6">
        <div className="mb-6 flex items-center justify-between gap-3">
          <h1 className="text-title font-semibold tracking-tight">Recept</h1>
          <SheetTrigger asChild>
            <Button variant="outline" className="gap-2">
              <Link2 className="h-4 w-4" />
              Importera
            </Button>
          </SheetTrigger>
        </div>

        {/* Search */}
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Sök recept eller ingrediens"
            aria-label="Sök recept"
            className="h-12 rounded-xl pl-10"
          />
        </div>

        <div className="mb-2 flex flex-wrap gap-2" aria-label="Kostupplägg">{[{ key: 'all', label: 'Alla upplägg' }, { key: 'fits', label: 'Passar ditt upplägg' }, { key: 'lchf', label: 'LCHF' }, { key: 'protein', label: 'Proteinrikt' }].map((filter) => <button key={filter.key} type="button" aria-pressed={dietFilter === filter.key} onClick={() => setDietFilter(filter.key)} className={`min-h-11 rounded-full border px-3 text-sm ${dietFilter === filter.key ? 'border-category-nutrition bg-category-nutrition-soft text-category-nutrition' : 'border-border bg-card text-foreground'}`}>{filter.label}</button>)}</div>
        <p className="mb-4 text-xs text-muted-foreground">LCHF: högst 10 g kolhydrater. Proteinrikt: minst 30 g protein per portion. Lågkolhydratmatchning: högst en tredjedel av dagsgränsen. Poäng och balanserat: alla recept.</p>
        {/* Filters */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar px-1 pb-2 pt-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setActiveFilter(f.key)}
              aria-pressed={activeFilter === f.key}
              className={`min-h-11 px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap border transition-colors ${
                activeFilter === f.key
                  ? 'border-brand bg-brand-soft text-foreground'
                  : 'border-transparent bg-muted text-muted-foreground hover:text-foreground'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Sort */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar px-1 pb-4 pt-1">
          {SORTS.filter((sort) => !pointsPaused || sort.key !== 'points_asc').map((s) => (
            <button
              key={s.key}
              onClick={() => setActiveSort(s.key)}
              aria-pressed={sort === s.key}
              className={`min-h-11 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap ${
                sort === s.key
                  ? 'bg-brand-soft text-foreground'
                  : 'text-muted-foreground'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {loading ? (
          <p role="status" className="py-8 text-center text-muted-foreground">Laddar recept…</p>
        ) : loadError ? (
          <p role="alert" className="py-8 text-center text-muted-foreground">Kunde inte läsa recepten</p>
        ) : filtered.length === 0 ? (
          <p className="py-12 text-center text-muted-foreground">Inga recept hittades</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map(({ recipe, classic }) => {
              const points = pointsPerPortion(recipe);
              const classicPoints = classic ? pointsPerPortion(classic) : null;
              const totalTime = (recipe.prep_time_min ?? 0) + (recipe.cook_time_min ?? 0);
              return (
                <article key={recipe.id} className="relative min-w-0 rounded-3xl bg-card shadow-card">
                  <Link
                    href={withLogContext(`/app/recept/${recipe.id}`, context)}
                    className="block h-full overflow-hidden rounded-3xl hover:bg-surface"
                  >
                    <RecipeImage recipe={recipe} classic={classic} lazy className="h-44 w-full" />
                    <div className="space-y-2 px-4 pb-4 pt-3">
                      <div className="flex flex-wrap gap-1">{[...(recipeSuitability(recipe, diet).lchf ? ['LCHF'] : []), ...(recipeSuitability(recipe, diet).highProtein ? ['Proteinrikt'] : [])].map((label) => <span key={label} className="rounded-full bg-category-nutrition-soft px-2 py-1 text-xs text-category-nutrition">{label}</span>)}</div>
                      <h2 className="break-words font-semibold leading-snug">{recipe.name}</h2>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        {!pointsPaused && (
                          classic ? (
                            <span className="flex items-center gap-1.5">
                              <span className="rounded-full bg-brand-soft px-2 py-0.5 font-medium text-foreground">
                                Nyttigare {points === null ? '–' : formatPoints(points)} p
                              </span>
                              <span className="rounded-full bg-muted px-2 py-0.5 font-medium">
                                Original {classicPoints === null ? '–' : formatPoints(classicPoints)} p
                              </span>
                            </span>
                          ) : (
                            <span className="rounded-full bg-brand-soft px-2 py-0.5 font-medium text-foreground">
                              {points === null ? 'Okända poäng' : `${formatPoints(points)} poäng per portion`}
                            </span>
                          )
                        )}
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {totalTime > 0 ? `${totalTime} min` : 'Tid saknas'}
                        </span>
                        {recipe.source_name && recipe.source_name !== 'Viktio' && <span>{recipe.source_name}</span>}
                      </div>
                    </div>
                  </Link>
                  <FavoriteButton favorites={favorites} target={{ column: 'recipe_id', id: recipe.id }}
                    name={recipe.name} className="absolute right-2 top-2 bg-surface shadow-card" />
                </article>
              );
            })}
          </div>
        )}

        <SheetContent side="bottom" aria-describedby={undefined}
          className="mx-auto max-h-[90dvh] max-w-md overflow-y-auto rounded-t-3xl pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <SheetTitle className="mb-4 pr-10">Importera recept</SheetTitle>

          {/* Mode toggle */}
          <div className="flex gap-2 mb-4 p-1 bg-muted rounded-xl">
            <button
              onClick={() => { setImportMode('search'); setSearchResults([]); }}
              aria-pressed={importMode === 'search'}
              className={`flex-1 min-h-11 py-2 rounded-lg text-sm font-medium transition-all ${importMode === 'search' ? 'bg-background shadow-sm' : 'text-muted-foreground'}`}
            >
              Sök recept
            </button>
            <button
              onClick={() => { setImportMode('url'); setSearchResults([]); }}
              aria-pressed={importMode === 'url'}
              className={`flex-1 min-h-11 py-2 rounded-lg text-sm font-medium transition-all ${importMode === 'url' ? 'bg-background shadow-sm' : 'text-muted-foreground'}`}
            >
              Klistra in URL
            </button>
          </div>

          {importMode === 'search' ? (
            <>
              <p className="text-sm text-muted-foreground mb-2">Sök efter recept från Köket.se och fler.</p>
              <div className="flex gap-2">
                <Input
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleRecipeSearch()}
                  placeholder="t.ex. flygande jakob"
                  aria-label="Sök efter recept att importera"
                  className="flex-1 h-12 rounded-xl"
                />
                <Button onClick={handleRecipeSearch} disabled={recipeSearching || importUrl.length < 2} className="h-12 rounded-xl">
                  {recipeSearching ? 'Söker…' : 'Sök'}
                </Button>
              </div>

              {searchResults.length > 0 && (
                <div className="mt-4 space-y-2">
                  {searchResults.map((r, i) => (
                    <button
                      key={i}
                      onClick={() => handleImport(r.url)}
                      disabled={importing}
                      className="w-full text-left p-3 rounded-xl border border-border hover:bg-brand-soft/50 transition-colors flex items-center justify-between gap-2"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{r.name}</p>
                        <p className="text-xs text-muted-foreground">{r.source}</p>
                      </div>
                      {importing ? <Loader2 className="h-4 w-4 animate-spin text-brand" /> : <Plus className="h-4 w-4 text-brand" />}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground mb-3">
                Klistra in en länk till ett recept från en svensk receptsida.
              </p>
              <Input
                value={importUrl}
                onChange={(e) => setImportUrl(e.target.value)}
                placeholder="https://www.ica.se/recept/..."
                aria-label="Länk till recept"
                className="h-12 rounded-xl mb-3"
                autoFocus
              />
              <Button
                onClick={() => handleImport(importUrl)}
                disabled={importing || !importUrl}
                className="w-full h-12 rounded-xl"
              >
                {importing ? 'Importerar...' : 'Importera recept'}
              </Button>
            </>
          )}
        </SheetContent>
      </div>
    </Sheet>
  );
}
