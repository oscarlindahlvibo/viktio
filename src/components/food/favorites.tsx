import { useEffect, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/components/providers/auth-provider';
import { getFoodFavorites, writeFoodFavorite, type FoodFavorite, type FoodFavoriteTarget } from '@/lib/food-log';

export function useFoodFavorites() {
  const { user } = useAuth();
  const userId = user?.id;
  const [result, setResult] = useState<{ userId: string; rows: FoodFavorite[] | null }>();
  const pending = useRef(new Set<string>());
  const [busy, setBusy] = useState<string[]>([]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void getFoodFavorites(userId).then((rows) => {
      if (active) setResult({ userId, rows });
    });
    return () => { active = false; };
  }, [userId]);

  const rows = result?.userId === userId ? result?.rows : null;

  async function toggle(target: FoodFavoriteTarget, name: string) {
    if (!rows || !userId || pending.current.has(target.id)) return;
    const selected = !rows.some((row) => row[target.column] === target.id);
    pending.current.add(target.id);
    setBusy([...pending.current]);
    try {
      await writeFoodFavorite(userId, target, selected);
      setResult((current) => {
        if (current?.userId !== userId || !current.rows) return current;
        const remaining = current.rows.filter((row) => row[target.column] !== target.id);
        if (!selected) return { userId, rows: remaining };
        const favorite = {
          food_id: null, recipe_id: null, saved_meal_id: null, [target.column]: target.id,
          food: target.column === 'food_id' ? { name } : null,
          recipe: target.column === 'recipe_id' ? { name } : null,
          saved_meal: target.column === 'saved_meal_id' ? { name } : null,
          created_at: new Date().toISOString(),
        };
        return { userId, rows: [favorite, ...remaining] };
      });
    } catch {
      toast.error('Kunde inte uppdatera favoriten');
    } finally {
      pending.current.delete(target.id);
      setBusy([...pending.current]);
    }
  }

  return { rows, busy, toggle };
}

export function FavoriteButton({ favorites, target, name, className = '' }: {
  favorites: ReturnType<typeof useFoodFavorites>;
  target: FoodFavoriteTarget;
  name: string;
  className?: string;
}) {
  if (!favorites.rows) return null;
  const selected = favorites.rows.some((row) => row[target.column] === target.id);
  return (
    <button type="button" aria-label={`Favoritmarkera ${name}`} aria-pressed={selected}
      disabled={favorites.busy.includes(target.id)} onClick={() => void favorites.toggle(target, name)}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-primary hover:bg-muted ${className}`}>
      <Star className={`h-5 w-5 ${selected ? 'fill-current' : ''}`} />
    </button>
  );
}
