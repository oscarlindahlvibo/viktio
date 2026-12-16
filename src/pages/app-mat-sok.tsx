
import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from '@/lib/navigation';
import { supabase } from '@/lib/supabase/client';
import { usePointsPause } from '@/components/safety/use-points-pause';
import { usePointEngineConfig } from '@/hooks/use-daily-data';
import { formatPoints } from '@/lib/points';
import type { FoodCategory } from '@/lib/types';
import { Search, ScanLine, X, Loader2, Star, BookOpen } from 'lucide-react';
import { Link } from '@/lib/navigation';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { readLogContext, withLogContext } from '@/lib/log-context';
import { FoodAddSheet } from '@/components/food-add-sheet';

import { FavoriteButton, useFoodFavorites } from '@/components/food/favorites';
import { QuickFoodLists } from '@/components/food/quick-food-lists';
import { mapExternalFood, mapLocalFood, nutrientLabel, searchFoodMatches, type LogFood } from '@/lib/food-log';

type SearchResponse = {
  term: string;
  results: LogFood[];
  error?: boolean;
};

export default function FoodSearchPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const context = readLogContext(searchParams);
  const [query, setQuery] = useState('');
  const [local, setLocal] = useState<SearchResponse | null>(null);
  const [external, setExternal] = useState<SearchResponse | null>(null);
  const [selectedFood, setSelectedFood] = useState<LogFood | null>(null);
  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const { config } = usePointEngineConfig();
  const favorites = useFoodFavorites();
  const { pointsPaused } = usePointsPause();

  // Load categories
  useEffect(() => {
    supabase
      .from('food_categories')
      .select('*')
      .order('name')
      .then(({ data }) => setCategories((data as FoodCategory[]) || []));
  }, []);

  const searchTerm = query.trim();
  useEffect(() => {
    if (searchTerm.length < 2) return;
    let active = true;
    const searchLocal = async () => {
      try {
        const matches = await searchFoodMatches(searchTerm, 20);
        const ids = matches?.map(({ id }) => id);
        if (!active) return;
        if (ids?.length === 0) {
          setLocal({ term: searchTerm, results: [] });
          return;
        }
        const query = supabase.from('foods').select(`
          id, name, brand, image_url, package_size, barcode, zero_point, status, serving_size_g,
          serving_description, manual_points, nutrition:food_nutrition(*)
        `).order('created_at', { referencedTable: 'nutrition', ascending: false });
        const { data, error } = ids ? await query.in('id', ids)
          : await query.ilike('name', `%${searchTerm}%`).order('name').limit(20);
        if (error) throw error;
        if (active) {
          const foods = data ?? [];
          const results = matches ? matches.flatMap((match) => {
            const food = foods.find(({ id }) => id === match.id);
            return food ? [mapLocalFood({
              ...food,
              serving_size_g: match.serving_size_g ?? food.serving_size_g,
              serving_description: match.serving_description ?? food.serving_description,
            }, config ?? undefined)] : [];
          }) : foods.map((food) => mapLocalFood(food, config ?? undefined));
          setLocal({ term: searchTerm, results });
        }
      } catch {
        if (active) setLocal({ term: searchTerm, error: true, results: [] });
      }
    };
    const searchExternal = async () => {
      try {
        const { data, error } = await supabase.functions.invoke<{ results: Parameters<typeof mapExternalFood>[0][] }>(
          'food-search', { body: { q: searchTerm } },
        );
        if (error || !Array.isArray(data?.results)) throw new Error();
        if (active) {
          setExternal({
            term: searchTerm,
            results: data.results.map((food) => mapExternalFood(food, config ?? undefined)),
          });
        }
      } catch {
        if (active) setExternal({ term: searchTerm, error: true, results: [] });
      }
    };

    const timer = setTimeout(() => {
      void searchLocal();
      void searchExternal();
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchTerm, config]);

  const localResponse = local?.term === searchTerm ? local : null;
  const externalResponse = external?.term === searchTerm ? external : null;
  const localBarcodes = new Set(localResponse?.results.flatMap((food) => food.barcode ? [food.barcode] : []));
  const results = [
    ...(localResponse?.results ?? []),
    ...(localResponse ? externalResponse?.results.filter((food) => !food.barcode || !localBarcodes.has(food.barcode)) ?? [] : []),
  ];
  const pending = !localResponse || !externalResponse;
  const searchFailed = localResponse?.error || externalResponse?.error;

  return (
    <div className="min-h-screen px-4 py-6 md:px-6">
      {/* Search header */}
      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={() => router.back()}
          aria-label="Stäng matsökningen"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl hover:bg-muted transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => {
              if (e.target.value.trim() !== searchTerm) {
                setLocal(null);
                setExternal(null);
              }
              setQuery(e.target.value);
            }}
            placeholder="Sök livsmedel"
            aria-label="Sök livsmedel"
            className="h-12 rounded-xl pl-10"
          />
        </div>
      </div>

      {searchTerm.length < 2 ? (
        <div className="space-y-6 animate-fade-in">
          <QuickFoodLists context={context} favorites={favorites} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Link
              href={withLogContext('/app/mat/skanna', context)}
              className="flex items-center gap-3 p-4 rounded-3xl bg-card shadow-card tap-scale"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted">
                <ScanLine className="h-5 w-5 stroke-[1.75] text-muted-foreground" />
              </div>
              <div>
                <p className="font-semibold text-sm">Skanna streckkod</p>
                <p className="text-xs text-muted-foreground">Använd kameran</p>
              </div>
            </Link>
            <Link
              href={withLogContext('/app/recept', context)}
              className="flex items-center gap-3 p-4 rounded-3xl bg-card shadow-card tap-scale"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted">
                <BookOpen className="h-5 w-5 stroke-[1.75] text-muted-foreground" />
              </div>
              <div>
                <p className="font-semibold text-sm">Sök recept</p>
                <p className="text-xs text-muted-foreground">Hitta inspiration</p>
              </div>
            </Link>
          </div>

          {/* Zero-point categories */}
          {!pointsPaused && categories.some((category) => category.zero_point) && <div>
            <div className="flex items-center gap-2 mb-3">
              <Star className="h-4 w-4 text-brand" />
              <h3 className="text-sm font-semibold text-muted-foreground">Mat med nollpoäng</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {categories.filter((c) => c.zero_point).map((cat) => (
                <div
                  key={cat.id}
                  className="px-3 py-1.5 rounded-full bg-brand-soft text-foreground text-sm font-medium"
                >
                  {cat.name}
                </div>
              ))}
            </div>
          </div>}
        </div>
      ) : (
        <div className="space-y-2 animate-fade-in">
          {results.map((food) => (
            <div key={food.id} className="flex items-center rounded-3xl bg-card shadow-card pr-1">
              <FoodResultRow food={food} pointsPaused={pointsPaused} onClick={() => setSelectedFood(food)} />
              {!food.id.startsWith('off_') && <FavoriteButton favorites={favorites}
                target={{ column: 'food_id', id: food.id }} name={food.name} />}
            </div>
          ))}
          {pending && (
            <p className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground" role="status">
              <Loader2 className="h-5 w-5 animate-spin text-brand" />
              Söker efter fler livsmedel…
            </p>
          )}
          {!pending && (
            <div className="py-4 text-center">
              {searchFailed && (
                <p className="mb-3 text-sm text-warning" role="status">
                  {results.length ? 'Kunde inte söka i alla källor.' : 'Kunde inte söka efter livsmedel.'}
                </p>
              )}
              {results.length === 0 && (
                <>
                  {!searchFailed && <p className="mb-3 text-muted-foreground">Inga träffar för ”{searchTerm}”.</p>}
                  <Button variant="outline" className="rounded-xl" onClick={() => {
                    const params = new URLSearchParams({ manual: '1', name: searchTerm });
                    router.push(withLogContext(`/app/mat/skanna?${params}`, context));
                  }}>
                    Lägg till mat manuellt
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Add sheet */}
      {selectedFood && (
        <FoodAddSheet
          food={selectedFood}
          favorites={favorites}
          context={context}
          onClose={() => setSelectedFood(null)}
          onAdded={(destination) => {
            setSelectedFood(null);
            toast.success('Tillagt i dagboken');
            router.push(withLogContext('/app', destination));
          }}
        />
      )}
    </div>
  );
}

function FoodResultRow({ food, pointsPaused, onClick }: { food: LogFood; pointsPaused: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-3 hover:bg-muted transition-all tap-scale text-left"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted flex-shrink-0 overflow-hidden">
        {food.image_url ? (
          <img src={food.image_url} alt={food.name} className="h-full w-full object-cover" />
        ) : (
          <span className="text-2xl">{food.zero_point ? '🥗' : '🍽️'}</span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm truncate">{food.name}</p>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {food.brand && <span className="truncate">{food.brand}</span>}
          {food.package_size && <span>• {food.package_size}</span>}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs text-muted-foreground">{nutrientLabel(food.kcal, 'kcal/100 g')}</span>
          <span className="text-xs text-muted-foreground">• {nutrientLabel(food.protein_g, 'g protein')}</span>
        </div>
      </div>
      {!pointsPaused && <div className="shrink-0 text-right">
        <span className="text-sm font-bold">{food.points_per_100g == null ? 'Okänt' : formatPoints(food.points_per_100g)}</span>
        <p className="text-[10px] text-muted-foreground">poäng/100 g</p>
      </div>}
    </button>
  );
}
