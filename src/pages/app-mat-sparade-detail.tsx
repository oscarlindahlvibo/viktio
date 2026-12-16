import { usePointsPause } from '@/components/safety/use-points-pause';
import { FavoriteButton, useFoodFavorites } from '@/components/food/favorites';
import { foodLogAmounts, foodLogPoints, type LogNutrition } from '@/lib/food-log';

import { useState, useEffect, useRef } from 'react';
import { Link, useParams, useSearchParams } from '@/lib/navigation';
import { supabase } from '@/lib/supabase/client';
import { readLogContext, withLogContext } from '@/lib/log-context';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { usePointEngineConfig } from '@/hooks/use-daily-data';
import { formatPoints } from '@/lib/points';
import type { SavedMealItem } from '@/lib/types';
import { Plus, Trash2, X, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export default function SavedMealDetailPage() {
  const context = readLogContext(useSearchParams());
  const params = useParams();
  const mealId = params.id as string;
  const { pointsPaused } = usePointsPause();
  const favorites = useFoodFavorites();
  const { config } = usePointEngineConfig();
  const [mealName, setMealName] = useState('');
  const [items, setItems] = useState<SavedMealItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{
    id: string; name: string; brand: string | null; zero_point: boolean;
    manual_points: number | null; nutrition: LogNutrition[];
  }[]>([]);
  const request = useRef(0);
  const [savingItem, setSavingItem] = useState(false);

  const loadMeal = async () => {
    const { data: meal } = await supabase
      .from('saved_meals')
      .select('name, total_points')
      .eq('id', mealId)
      .maybeSingle();
    if (meal) setMealName(meal.name);

    const { data: mealItems } = await supabase
      .from('saved_meal_items')
      .select('*')
      .eq('saved_meal_id', mealId);
    setItems((mealItems as SavedMealItem[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadMeal();
  }, [mealId]);

  const handleSearch = async (q: string) => {
    const version = ++request.current;
    if (q.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const { data } = await supabase
      .from('foods')
      .select(`
        id, name, brand, zero_point, manual_points,
        nutrition:food_nutrition(kcal, protein_g, carbohydrate_g, fat_g, saturated_fat_g, fiber_g, sodium_mg, sugar_g, per_amount, unit)
      `)
      .ilike('name', `%${q.trim()}%`)
      .order('created_at', { referencedTable: 'nutrition', ascending: false })
      .limit(15);
    if (version === request.current) setSearchResults(data ?? []);
  };

  const handleAddItem = async (food: typeof searchResults[0]) => {
    if (savingItem) return;
    const weightG = 100;
    const nutrition = food.nutrition[0] ?? null;
    const points = foodLogPoints(nutrition, weightG, food.zero_point, food.manual_points, config ?? undefined);
    const amounts = foodLogAmounts(nutrition, weightG);
    if (points == null || amounts.kcal == null) {
      toast.error('Varans energivärde är okänt');
      return;
    }

    setSavingItem(true);
    try {
      const { error } = await supabase.from('saved_meal_items').insert({
        saved_meal_id: mealId, food_id: food.id, name: food.name, quantity: 1,
        unit: 'serving', weight_g: weightG, points, kcal: amounts.kcal, protein_g: amounts.protein_g ?? 0,
      });
      if (error) {
        toast.error('Kunde inte lägga till matvaran');
        return;
      }

      request.current++;
      setShowSearch(false);
      setSearchQuery('');
      setSearchResults([]);
      await updateTotalPoints();
      toast.success('Tillagd');
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    if (savingItem) return;
    setSavingItem(true);
    try {
      const { error } = await supabase.from('saved_meal_items').delete().eq('id', itemId);
      if (error) toast.error('Kunde inte ta bort matvaran');
      else await updateTotalPoints();
    } finally {
      setSavingItem(false);
    }
  };

  const updateTotalPoints = async () => {
    const { data, error } = await supabase.from('saved_meal_items').select('*').eq('saved_meal_id', mealId);
    if (error) {
      toast.error('Kunde inte läsa måltiden efter ändringen');
      return;
    }
    const updatedItems = (data ?? []) as SavedMealItem[];
    setItems(updatedItems);
    const total = updatedItems.reduce((sum, item) => sum + item.points, 0);
    const { error: totalError } = await supabase.from('saved_meals').update({ total_points: total }).eq('id', mealId);
    if (totalError) toast.error('Kunde inte uppdatera måltidens totalsumma');
  };

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen text-muted-foreground">Laddar...</div>;
  }

  const totalPoints = items.reduce((sum, i) => sum + i.points, 0);

  return (
    <div className="px-4 pt-6 pb-4 min-h-screen">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">{mealName}</h1>
          {!pointsPaused && <p className="text-sm text-muted-foreground">{formatPoints(totalPoints)} poäng totalt</p>}
        </div>
        <div className="flex items-center">
        <FavoriteButton favorites={favorites} target={{ column: 'saved_meal_id', id: mealId }} name={mealName} />
        <Link href={withLogContext('/app/mat/sparade', context)} aria-label="Tillbaka till sparade måltider"
          className="grid h-11 w-11 place-items-center rounded-xl hover:bg-muted">
          <X className="h-5 w-5" />
        </Link>
        </div>
      </div>

      <Sheet open={showSearch} onOpenChange={setShowSearch}>
        <SheetTrigger asChild>
          <Button className="mb-4 h-12 w-full rounded-xl">
            <Plus className="mr-2 h-5 w-5" />
            Lägg till matvara
          </Button>
        </SheetTrigger>
        <SheetContent side="bottom" aria-describedby={undefined}
          className="mx-auto max-h-[90dvh] max-w-md overflow-y-auto rounded-t-3xl pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <SheetTitle className="mb-4 pr-10">Lägg till matvara</SheetTitle>
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <Input value={searchQuery} onChange={(event) => {
              setSearchQuery(event.target.value);
              handleSearch(event.target.value);
            }} aria-label="Sök matvara" placeholder="Sök matvara" className="h-12 rounded-xl pl-10" />
          </div>
          <div className="space-y-2">
            {searchResults.map((food) => (
              <button key={food.id} disabled={savingItem} onClick={() => handleAddItem(food)}
                className="flex min-h-[44px] w-full items-center justify-between rounded-2xl border border-border bg-card p-3 text-left hover:border-primary/30 tap-scale">
                <div>
                  <p className="text-sm font-medium">{food.name}</p>
                  {food.nutrition[0]?.kcal == null && <p className="text-xs text-muted-foreground">Okänd energi</p>}
                  {food.brand && <p className="text-xs text-muted-foreground">{food.brand}</p>}
                </div>
                <Plus className="h-5 w-5 text-primary" />
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      {items.length === 0 ? (
        <p className="text-center text-muted-foreground py-8">Inga matvaror än</p>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.id} className="flex items-center justify-between p-3 rounded-2xl bg-card border border-border">
              <div>
                <p className="font-medium text-sm">{item.name}</p>
                <p className="text-xs text-muted-foreground">
                  {item.weight_g} g • {item.kcal} kcal • {item.protein_g} g protein
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!pointsPaused && <span className="font-semibold text-sm">{formatPoints(item.points)}</span>}
                <button
                  disabled={savingItem} onClick={() => handleDeleteItem(item.id)}
                  aria-label={`Ta bort ${item.name}`}
                  className="grid h-11 w-11 place-items-center rounded-lg text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  );
}
