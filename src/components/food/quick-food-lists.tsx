import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/components/providers/auth-provider';
import { usePointEngineConfig } from '@/hooks/use-daily-data';
import { useRouter } from '@/lib/navigation';
import { addQuickFood, getRecentFoods, type FoodFavoriteTarget, type RecentFood } from '@/lib/food-log';
import { formatLogContext, withLogContext, type LogContext } from '@/lib/log-context';
import { FavoriteButton, type useFoodFavorites } from './favorites';
import { showFoodLogUndo } from './undo';

interface QuickFood {
  name: string;
  target: FoodFavoriteTarget;
  recent?: RecentFood;
}

export function recentAmountLabel(recent?: RecentFood) {
  if (!recent) return '';
  const isPortion = ['portion', 'portioner', 'serving'].includes(recent.unit);
  const unit = isPortion ? (recent.quantity > 1 ? 'portioner' : 'portion')
    : recent.unit === 'piece' ? 'st' : recent.unit;
  return `${recent.quantity.toLocaleString('sv-SE')} ${unit}`;
}

export function QuickFoodLists({ context, favorites, onSelect }: {
  context: LogContext;
  favorites: ReturnType<typeof useFoodFavorites>;
  onSelect?: (row: QuickFood) => void;
}) {
  const { user } = useAuth();
  const router = useRouter();
  const { config, engineVersionId } = usePointEngineConfig();
  const [recent, setRecent] = useState<{ userId: string; rows: RecentFood[] | null }>();
  const [adding, setAdding] = useState(false);
  const pending = useRef(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void getRecentFoods(8).then((rows) => {
      if (active) setRecent({ userId: user.id, rows });
    });
    return () => { active = false; };
  }, [user?.id]);

  const recentRows: QuickFood[] = (recent?.userId === user?.id ? recent?.rows ?? [] : []).flatMap<QuickFood>((row) => {
    if (row.food_id) return [{ name: row.name, recent: row, target: { column: 'food_id', id: row.food_id } }];
    if (row.recipe_id) return [{ name: row.name, recent: row, target: { column: 'recipe_id', id: row.recipe_id } }];
    return [];
  });
  const favoriteRows: QuickFood[] = (favorites.rows ?? []).flatMap<QuickFood>((row) => {
    if (row.food_id && row.food) return [{
      name: row.food.name, target: { column: 'food_id', id: row.food_id },
      recent: recentRows.find(({ target }) => target.column === 'food_id' && target.id === row.food_id)?.recent,
    }];
    if (row.recipe_id && row.recipe) return [{
      name: row.recipe.name, target: { column: 'recipe_id', id: row.recipe_id },
      recent: recentRows.find(({ target }) => target.column === 'recipe_id' && target.id === row.recipe_id)?.recent,
    }];
    if (row.saved_meal_id && row.saved_meal) {
      return [{ name: row.saved_meal.name, target: { column: 'saved_meal_id', id: row.saved_meal_id } }];
    }
    return [];
  });

  async function add(row: QuickFood) {
    if (!user || pending.current) return;
    pending.current = true;
    setAdding(true);
    try {
      const ids = await addQuickFood(user.id, row.target, context, config ?? undefined, engineVersionId, row.recent);
      showFoodLogUndo(`${row.name} har lagts till`, user.id, ids);
      router.push(withLogContext('/app', context));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Kunde inte lägga till i dagboken');
    } finally {
      pending.current = false;
      setAdding(false);
    }
  }

  if (!recentRows.length && !favoriteRows.length) return null;
  return (
    <div className="mb-5 space-y-4">
      {!onSelect && <p className="text-sm font-medium">{formatLogContext(context)}</p>}
      {([['Senaste', recentRows], ['Favoriter', favoriteRows]] as const).map(([title, rows]) => rows.length > 0 && (
        <section key={title}>
          <h2 className="mb-2 text-sm font-semibold">{title}</h2>
          <ul className="divide-y rounded-3xl bg-card shadow-card px-2">
            {rows.map((row) => (
              <li key={row.target.id} className="flex items-center gap-1">
                <button type="button" onClick={() => onSelect ? onSelect(row) : void add(row)} disabled={adding}
                  aria-label={`Lägg till ${row.name}`}
                  className="flex min-h-[44px] min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-2 py-2 text-left hover:bg-muted">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{row.name}</span>
                    {row.recent && <span className="text-xs text-muted-foreground">{recentAmountLabel(row.recent)}</span>}
                  </span>
                  <Plus className="h-4 w-4 shrink-0 text-brand" />
                </button>
                <FavoriteButton favorites={favorites} target={row.target} name={row.name} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
