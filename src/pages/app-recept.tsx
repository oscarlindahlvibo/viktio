import { usePointsPause } from '@/components/safety/use-points-pause';
import { FavoriteButton, useFoodFavorites } from '@/components/food/favorites';

import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { Recipe } from '@/lib/types';
import { formatPoints } from '@/lib/points';
import { Utensils, Search, Link2, Clock, Users, Flame, Plus, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Link, useRouter, useSearchParams } from '@/lib/navigation';
import { readLogContext, recipeLogAmounts, withLogContext } from '@/lib/log-context';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { callFunction } from '@/lib/api';

const FILTERS = [
  { key: 'all', label: 'Alla' },
  { key: 'breakfast', label: 'Frukost' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Middag' },
  { key: 'snack', label: 'Mellanmål' },
  { key: 'hogprotein', label: 'Högprotein' },
  { key: 'vegetarisk', label: 'Vegetariskt' },
  { key: 'vegan', label: 'Veganskt' },
  { key: 'snabb', label: 'Snabbt' },
  { key: 'laggpoints', label: 'Låga poäng' },
  { key: 'familjevanlig', label: 'Familjevänligt' },
];

const SORTS = [
  { key: 'points_asc', label: 'Lägst poäng' },
  { key: 'protein_desc', label: 'Högst protein' },
  { key: 'time_asc', label: 'Kortast tid' },
  { key: 'name_asc', label: 'A–Ö' },
];

export default function RecipesPage() {
  const { pointsPaused } = usePointsPause();
  const favorites = useFoodFavorites();
  const { push: navigate } = useRouter();
  const context = readLogContext(useSearchParams());
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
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
    supabase
      .from('recipes')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setRecipes((data as Recipe[]) || []);
        setLoading(false);
      });
  }, []);

  const filtered = useMemo(() => {
    let result = [...recipes];

    if (query) {
      const q = query.toLowerCase();
      result = result.filter((r) => r.name.toLowerCase().includes(q));
    }

    if (activeFilter !== 'all' && (!pointsPaused || activeFilter !== 'laggpoints')) {
      result = result.filter((r) => {
        if (['breakfast', 'lunch', 'dinner', 'snack'].includes(activeFilter)) {
          return r.meal_type === activeFilter;
        }
        return r.tags?.includes(activeFilter);
      });
    }

    switch (pointsPaused && activeSort === 'points_asc' ? 'name_asc' : activeSort) {
      case 'points_asc':
        result.sort((a, b) => (a.total_points / a.servings) - (b.total_points / b.servings));
        break;
      case 'protein_desc':
        result.sort((a, b) => b.protein_per_serving - a.protein_per_serving);
        break;
      case 'time_asc':
        result.sort((a, b) => ((a.prep_time_min || 0) + (a.cook_time_min || 0)) - ((b.prep_time_min || 0) + (b.cook_time_min || 0)));
        break;
      case 'name_asc':
        result.sort((a, b) => a.name.localeCompare(b.name, 'sv'));
        break;
    }

    return result;
  }, [recipes, query, activeFilter, activeSort, pointsPaused]);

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
            placeholder="Sök recept"
            aria-label="Sök recept"
            className="h-12 rounded-xl pl-10"
          />
        </div>

        {/* Filters */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar px-1 pb-2 pt-1">
          {FILTERS.filter((filter) => !pointsPaused || filter.key !== 'laggpoints').map((f) => (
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
              aria-pressed={(pointsPaused && activeSort === 'points_asc' ? 'name_asc' : activeSort) === s.key}
              className={`min-h-11 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap ${
                (pointsPaused && activeSort === 'points_asc' ? 'name_asc' : activeSort) === s.key
                  ? 'bg-brand-soft text-foreground'
                  : 'text-muted-foreground'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Recipe cards */}
        {loading ? (
          <div className="text-center py-8 text-muted-foreground">Laddar recept...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            Inga recept hittades
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((recipe) => {
              const pointsPerServing = recipeLogAmounts(recipe, 1).points;
              const totalTime = (recipe.prep_time_min || 0) + (recipe.cook_time_min || 0);
              return (
                <div key={recipe.id} className="relative min-w-0">
                  <Link
                    href={withLogContext(`/app/recept/${recipe.id}`, context)}
                    className="block rounded-3xl bg-card shadow-card overflow-hidden tap-scale hover:bg-surface transition-colors"
                  >
                    <div className="flex">
                      <div className="m-2 grid w-16 shrink-0 place-items-center self-stretch overflow-hidden rounded-2xl bg-muted sm:w-20">
                        {recipe.image_url ? (
                          <img loading="lazy" src={recipe.image_url} alt={recipe.name} className="h-full w-full object-cover" />
                        ) : (
                          <Utensils className="h-6 w-6 stroke-[1.65] text-muted-foreground" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 py-4 pl-1 pr-12">
                        <h2 className="break-words font-semibold leading-snug">{recipe.name}</h2>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {totalTime} min
                          </span>
                          <span className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {recipe.servings} portioner
                          </span>
                          <span className="flex items-center gap-1">
                            <Flame className="h-3 w-3" />
                            {Math.round(recipe.kcal_per_serving)} kcal
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {!pointsPaused && <span className="px-2 py-0.5 rounded-full bg-brand-soft text-foreground text-xs font-medium">
                            {formatPoints(pointsPerServing)} poäng/portion
                          </span>}
                          {recipe.source_name && recipe.source_name !== 'Viktio' && (
                            <span className="text-xs text-muted-foreground">{recipe.source_name}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </Link>
                  <FavoriteButton favorites={favorites} target={{ column: 'recipe_id', id: recipe.id }}
                    name={recipe.name} className="absolute right-1 top-1" />
                </div>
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
