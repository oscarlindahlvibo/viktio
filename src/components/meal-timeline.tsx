import type { TrackingMode } from '@/lib/diet';

import { Link } from '@/lib/navigation';
import { useState } from 'react';
import type { FoodLogEntry, MealType } from '@/lib/types';
import { MEAL_LABELS } from '@/hooks/use-daily-data';
import { formatPoints } from '@/lib/points';
import { Trash2, Plus, ChevronRight, Bookmark } from 'lucide-react';
import { EditLogEntrySheet } from './edit-log-entry-sheet';
import { supabase } from '@/lib/supabase/client';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { CopyYesterdayButton } from '@/components/food/diary-copy';
import { withLogContext } from '@/lib/log-context';

interface MealTimelineProps {
  trackingMode?: TrackingMode;
  meals: Record<string, FoodLogEntry[]>;
  onDelete: (id: string) => void;
  date: string;
  onUpdated?: () => void;
  yesterdayMeals: MealType[];
  copying: boolean;
  onCopyYesterday: (meal: MealType) => void;
}

const MEAL_STYLES: Record<MealType, string> = {
  breakfast: 'bg-category-breakfast-soft text-category-breakfast',
  lunch: 'bg-category-lunch-soft text-category-lunch',
  dinner: 'bg-category-dinner-soft text-category-dinner',
  snack: 'bg-category-snack-soft text-category-snack',
};

export function MealTimeline({ meals, onDelete, date, onUpdated, yesterdayMeals, copying, onCopyYesterday, trackingMode = 'points' }: MealTimelineProps) {
  const unit = trackingMode === 'points' ? 'poäng' : trackingMode === 'carbs' ? 'g kolhydrater' : 'kcal';
  const value = (entry: FoodLogEntry) => trackingMode === 'points' ? entry.points : trackingMode === 'carbs' ? entry.carbohydrate_g : entry.kcal;
  const mealTypes: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
  const [editingEntry, setEditingEntry] = useState<FoodLogEntry | null>(null);
  const [savingMealType, setSavingMealType] = useState<string | null>(null);
  const [mealName, setMealName] = useState('');
  const [savingMeal, setSavingMeal] = useState(false);

  const handleEditClose = () => {
    setEditingEntry(null);
    if (onUpdated) onUpdated();
  };

  const handleSaveMealAsFavorite = async (mealType: string) => {
    if (!mealName) return;
    setSavingMeal(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error('Inte inloggad');
      setSavingMeal(false);
      return;
    }

    const entries = meals[mealType] || [];
    const totalPoints = entries.reduce((sum, e) => sum + e.points, 0);

    const { data: savedMeal, error: mealError } = await supabase
      .from('saved_meals')
      .insert({
        user_id: user.id,
        name: mealName,
        meal_type: mealType,
        total_points: totalPoints,
      })
      .select('id')
      .single();

    if (mealError || !savedMeal) {
      toast.error('Kunde inte spara måltid');
      setSavingMeal(false);
      return;
    }

    const items = entries.map((e) => ({
      saved_meal_id: savedMeal.id,
      food_id: e.food_id,
      recipe_id: e.recipe_id,
      name: e.name,
      quantity: e.quantity,
      unit: e.unit,
      weight_g: e.weight_g,
      points: e.points,
      kcal: e.kcal,
      protein_g: e.protein_g,
    }));

    const { error: itemsError } = await supabase.from('saved_meal_items').insert(items);

    setSavingMeal(false);
    if (itemsError) {
      toast.error('Kunde inte spara matvaror');
    } else {
      toast.success('Måltiden sparades');
      setSavingMealType(null);
      setMealName('');
    }
  };

  return (
    <div className="space-y-3">
      {mealTypes.map((mealType) => {
        const entries = meals[mealType] || [];
        const mealPoints = entries.reduce((sum, e) => sum + value(e), 0);


        return (
          <div key={mealType} className="overflow-hidden rounded-3xl bg-card shadow-card">
            <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
              <div className="flex items-center gap-2">
                <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${MEAL_STYLES[mealType]}`}>
                  <img src={`/illustrations/${mealType}.webp`} alt="" width="64" height="64" className="h-14 w-14" />
                </div>
                <span className="font-semibold">{MEAL_LABELS[mealType]}</span>
              </div>
              <span className="text-sm font-medium text-muted-foreground">{formatPoints(mealPoints)} {unit}</span>
            </div>

            {entries.length > 0 ? (
              <div className="px-4 pb-2 space-y-1">
                {entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between py-2 border-t border-border group"
                  >
                    <button
                      onClick={() => setEditingEntry(entry)}
                      className="flex-1 min-h-[44px] min-w-0 text-left tap-scale"
                    >
                      <div className="flex items-center gap-1">
                        <p className="text-sm font-medium truncate">{entry.name}</p>
                        <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {entry.weight_g ? `${entry.weight_g} g • ` : entry.recipe_id ? `${entry.quantity.toLocaleString('sv-SE')} ${entry.quantity === 1 ? 'portion' : 'portioner'} • ` : ''}
                        {Math.round(entry.kcal)} kcal • {Math.round(entry.protein_g)} g protein
                      </p>
                    </button>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{formatPoints(value(entry))} {unit}</span>
                      <button
                        onClick={() => onDelete(entry.id)}
                        aria-label={`Ta bort ${entry.name}`}
                        className="grid h-11 w-11 place-items-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-4 pb-3">
                <p className="text-xs text-muted-foreground">Inget loggat</p>
              </div>
            )}

            {entries.length > 0 && savingMealType === mealType && (
              <div className="px-4 py-3 border-t border-border space-y-2 animate-scale-in">
                <Input
                  value={mealName}
                  onChange={(e) => setMealName(e.target.value)}
                  placeholder="Namn på sparad måltid"
                  className="h-11 rounded-xl"
                  autoFocus
                />
                <div className="flex gap-2">
                  <Button
                    onClick={() => handleSaveMealAsFavorite(mealType)}
                    disabled={savingMeal || !mealName}
                    className="flex-1 h-11 rounded-xl"
                  >
                    {savingMeal ? 'Sparar...' : 'Spara'}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => { setSavingMealType(null); setMealName(''); }}
                    className="h-11 rounded-xl"
                  >
                    Avbryt
                  </Button>
                </div>
              </div>
            )}

            {entries.length > 0 && savingMealType !== mealType && (
              <button
                onClick={() => { setSavingMealType(mealType); setMealName(`${MEAL_LABELS[mealType]} ${new Date(`${date}T12:00:00`).toLocaleDateString('sv-SE')}`); }}
                className="flex items-center gap-1 min-h-[44px] px-4 py-2 text-xs font-medium text-muted-foreground border-t border-border hover:bg-muted/50 transition-colors w-full"
              >
                <Bookmark className="h-3 w-3" />
                Spara måltid
              </button>
            )}

            <div className="flex flex-wrap items-center gap-x-1 px-2 pb-1">
              <Link href={withLogContext('/app/mat/sok', { date, meal: mealType })}
                aria-label={`Lägg till mat · ${MEAL_LABELS[mealType]}`}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2 text-sm font-medium text-brand hover:bg-muted">
                <Plus className="h-4 w-4" />
                Lägg till
              </Link>
              {yesterdayMeals.includes(mealType) && (
                <CopyYesterdayButton meal={mealType} disabled={copying} onCopy={onCopyYesterday} />
              )}
            </div>
          </div>
        );
      })}

      {editingEntry && (
        <EditLogEntrySheet
          entry={editingEntry}
          onClose={() => setEditingEntry(null)}
          onUpdated={handleEditClose}
        />
      )}
    </div>
  );
}
