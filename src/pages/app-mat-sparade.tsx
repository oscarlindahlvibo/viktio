
import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from '@/lib/navigation';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/auth-provider';
import type { MealType, SavedMeal } from '@/lib/types';
import { formatPoints } from '@/lib/points';
import { Plus, Trash2, X, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Link } from '@/lib/navigation';
import { MEALS, formatLogContext, readLogContext, withLogContext } from '@/lib/log-context';

export default function SavedMealsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const context = readLogContext(searchParams);
  const { user } = useAuth();
  const [meals, setMeals] = useState<SavedMeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newMealName, setNewMealName] = useState('');
  const [newMealType, setNewMealType] = useState<MealType>(context.meal);
  const [addingMealId, setAddingMealId] = useState<string | null>(null);

  const loadMeals = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('saved_meals')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    setMeals((data as SavedMeal[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadMeals();
  }, [user]);

  const handleCreateMeal = async () => {
    if (!user || !newMealName) return;
    const { data, error } = await supabase
      .from('saved_meals')
      .insert({
        user_id: user.id,
        name: newMealName,
        meal_type: newMealType,
        total_points: 0,
      })
      .select('id')
      .single();
    if (error) {
      toast.error('Kunde inte skapa måltid');
      return;
    }
    toast.success('Måltid skapad');
    setShowCreate(false);
    setNewMealName('');
    loadMeals();
    // Navigate to meal detail
    router.push(withLogContext(`/app/mat/sparade/${data.id}`, context));
  };

  const handleDeleteMeal = async (id: string) => {
    const { error } = await supabase.from('saved_meals').delete().eq('id', id);
    if (error) {
      toast.error('Kunde inte ta bort');
    } else {
      toast.success('Borttagen');
      loadMeals();
    }
  };

  const handleQuickAdd = async (meal: SavedMeal) => {
    if (!user || addingMealId) return;
    setAddingMealId(meal.id);
    try {
      const { data: items, error: itemsError } = await supabase
        .from('saved_meal_items')
        .select('*')
        .eq('saved_meal_id', meal.id);
      if (itemsError) throw new Error('Kunde inte läsa den sparade måltiden');
      if (!items?.length) throw new Error('Måltiden har inga matvaror än');

      const inserts = items.map((item) => ({
        user_id: user.id,
        saved_meal_id: meal.id,
        food_id: item.food_id,
        recipe_id: item.recipe_id,
        name: item.name,
        meal_type: context.meal,
        quantity: item.quantity,
        unit: item.unit,
        weight_g: item.weight_g,
        kcal: item.kcal,
        protein_g: item.protein_g,
        carbohydrate_g: 0,
        fat_g: 0,
        fiber_g: 0,
        points: item.points,
        logged_at: context.date,
      }));

      const { error } = await supabase.from('food_log').insert(inserts);
      if (error) throw new Error('Kunde inte lägga till måltiden i dagboken');
      toast.success(`${meal.name} har lagts till`);
      router.push(withLogContext('/app', context));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Kunde inte lägga till måltiden i dagboken');
    } finally {
      setAddingMealId(null);
    }
  };

  return (
    <div className="px-4 pt-6 pb-4 min-h-screen">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Mina måltider</h1>
          <p className="text-sm text-muted-foreground">Spara och återanvänd dina favoriter</p>
        </div>
        <button
          onClick={() => router.back()}
          aria-label="Stäng sparade måltider"
          className="grid h-11 w-11 place-items-center rounded-xl hover:bg-muted"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <Button
        onClick={() => setShowCreate(true)}
        className="w-full h-12 rounded-xl mb-4"
      >
        <Plus className="h-5 w-5 mr-2" />
        Skapa ny måltid
      </Button>

      {showCreate && (
        <div className="rounded-2xl bg-card border border-border p-4 mb-4 space-y-3 animate-scale-in">
          <div>
            <label className="text-sm font-medium">Namn</label>
            <Input
              value={newMealName}
              onChange={(e) => setNewMealName(e.target.value)}
              placeholder="t.ex. Min vanliga frukost"
              className="h-12 rounded-xl"
              autoFocus
            />
          </div>
          <div>
            <label className="text-sm font-medium">Måltidstyp</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-1">
              {(Object.entries(MEALS) as [MealType, string][]).map(([value, label]) => (
                <button
                  key={value}
                  aria-pressed={newMealType === value}
                  onClick={() => setNewMealType(value)}
                  className={`min-h-11 py-2 rounded-xl text-sm font-medium border-2 ${
                    newMealType === value
                      ? 'border-primary bg-primary text-white'
                      : 'border-border'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={handleCreateMeal} className="flex-1 rounded-xl">Skapa</Button>
            <Button variant="outline" onClick={() => setShowCreate(false)} className="rounded-xl">Avbryt</Button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-center py-8 text-muted-foreground">Laddar...</div>
      ) : meals.length === 0 ? (
        <div className="text-center py-12">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted mx-auto mb-4">
            <BookOpen className="h-8 w-8 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground mb-4">Inga sparade måltider än</p>
          <p className="text-sm text-muted-foreground">Skapa en måltid för att snabbt kunna lägga till flera matvaror samtidigt.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm font-medium">{formatLogContext(context)}</p>
          {meals.map((meal) => (
            <div
              key={meal.id}
              className="rounded-2xl bg-card border border-border p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex-1">
                  <p className="font-semibold">{meal.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {meal.meal_type ? MEALS[meal.meal_type] : 'Mellanmål'}
                    {' • '}
                    {formatPoints(meal.total_points)} poäng
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={withLogContext(`/app/mat/sparade/${meal.id}`, context)}
                    className="inline-flex min-h-11 items-center px-3 py-2 rounded-xl text-sm font-medium text-primary bg-primary-lighter tap-scale"
                  >
                    Redigera
                  </Link>
                  <button
                    onClick={() => handleQuickAdd(meal)}
                    disabled={addingMealId !== null}
                    className="inline-flex min-h-11 items-center px-3 py-2 rounded-xl text-sm font-medium bg-primary text-white tap-scale"
                  >
                    {addingMealId === meal.id ? 'Sparar…' : 'Lägg till'}
                  </button>
                  <button
                    onClick={() => handleDeleteMeal(meal.id)}
                    aria-label={`Ta bort ${meal.name}`}
                    className="grid h-11 w-11 place-items-center rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
