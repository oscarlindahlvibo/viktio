
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { FoodLogEntry, MealType } from '@/lib/types';
import { Minus, Plus, Trash2, Bookmark, Check } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { formatPoints } from '@/lib/points';
import { usePointsPause } from '@/components/safety/use-points-pause';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { PortionPresets } from '@/components/food/portion-presets';
import { portionGrams, scaleLogEntry } from '@/lib/food-log';

interface EditLogEntrySheetProps {
  entry: FoodLogEntry;
  onClose: () => void;
  onUpdated: () => void;
}

const MEAL_OPTIONS: { value: MealType; label: string }[] = [
  { value: 'breakfast', label: 'Frukost' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Middag' },
  { value: 'snack', label: 'Mellanmål' },
];

export function EditLogEntrySheet({ entry, onClose, onUpdated }: EditLogEntrySheetProps) {
  const { pointsPaused } = usePointsPause();
  const isRecipe = Boolean(entry.recipe_id);
  const [selectedMeal, setSelectedMeal] = useState<MealType>(entry.meal_type);
  const [amount, setAmount] = useState<number>(Number(entry.quantity) || 1);
  const [unit, setUnit] = useState(isRecipe ? 'portioner' : entry.unit || 'g');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showSaveMeal, setShowSaveMeal] = useState(false);
  const [mealName, setMealName] = useState('');
  const [mealTypeForSave, setMealTypeForSave] = useState<MealType>(entry.meal_type);

  const storedServing = Number(entry.nutrition_snapshot?.serving_size_g);
  const loggedInWeight = entry.unit === 'g' || entry.unit === 'ml';
  const [serving, setServing] = useState(storedServing > 0 ? storedServing : 100);
  const [loadingServing, setLoadingServing] = useState(Boolean(entry.food_id && loggedInWeight && !(storedServing > 0)));
  useEffect(() => {
    if (!entry.food_id || !loggedInWeight || storedServing > 0) return;
    let active = true;
    void supabase.from('foods').select('serving_size_g, serving_description').eq('id', entry.food_id)
      .maybeSingle().then(({ data }) => {
        if (!active) return;
        if (data) setServing(portionGrams(data));
        setLoadingServing(false);
      });
    return () => { active = false; };
  }, [entry.food_id, loggedInWeight, storedServing]);

  const originalQuantity = Number(entry.quantity) || 1;
  const gramsPerPortion = loggedInWeight
    ? serving
    : Number(entry.weight_g) / originalQuantity || (entry.unit === 'piece' ? 60 : 100);
  const scaledNutrition = scaleLogEntry(entry, amount, unit, gramsPerPortion);
  const validAmount = Number.isFinite(amount) && amount > 0;
  const isWeight = unit === 'g' || unit === 'ml';
  const step = isWeight ? 25 : 0.5;
  const unitLabel = unit === 'g' ? 'gram' : unit === 'piece' ? 'styck' : unit === 'ml' ? 'ml' : 'portioner';

  const handleSave = async () => {
    if (!validAmount || saving || deleting) return;
    setSaving(true);
    const { error } = await supabase
      .from('food_log')
      .update({
        meal_type: selectedMeal,
        ...scaledNutrition,
      })
      .eq('id', entry.id);

    setSaving(false);
    if (error) {
      toast.error('Kunde inte uppdatera');
    } else {
      toast.success('Uppdaterad');
      onUpdated();
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    const { error } = await supabase.from('food_log').delete().eq('id', entry.id);
    setDeleting(false);
    if (error) {
      toast.error('Kunde inte ta bort');
    } else {
      toast.success('Borttagen');
      onUpdated();
    }
  };

  const handleSaveAsMeal = async () => {
    if (!mealName.trim() || !validAmount || saving || deleting) return;
    setSaving(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error('Inte inloggad');
      setSaving(false);
      return;
    }

    const { data: savedMeal, error: mealError } = await supabase
      .from('saved_meals')
      .insert({
        user_id: user.id,
        name: mealName,
        meal_type: mealTypeForSave,
        total_points: scaledNutrition.points,
      })
      .select('id')
      .single();

    if (mealError || !savedMeal) {
      toast.error('Kunde inte spara måltid');
      setSaving(false);
      return;
    }

    const { error: itemError } = await supabase.from('saved_meal_items').insert({
      saved_meal_id: savedMeal.id,
      food_id: entry.food_id,
      recipe_id: entry.recipe_id,
      name: entry.name,
      quantity: amount,
      unit,
      weight_g: scaledNutrition.weight_g,
      points: scaledNutrition.points,
      kcal: scaledNutrition.kcal,
      protein_g: scaledNutrition.protein_g,
    });

    setSaving(false);
    if (itemError) {
      toast.error('Kunde inte spara matvara');
    } else {
      toast.success('Måltiden sparades');
      setShowSaveMeal(false);
      setMealName('');
    }
  };

  const adjustAmount = (delta: number) => {
    setAmount((value) => Math.max(isWeight ? 1 : 0.25, value + delta));
  };

  return (
    <Sheet open onOpenChange={(open) => { if (!open && !saving && !deleting) onClose(); }}>
      <SheetContent side="bottom" aria-describedby={undefined}
        className="mx-auto max-h-[90dvh] max-w-md overflow-y-auto rounded-t-3xl px-0 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="px-5 pb-3 pr-16">
          <SheetTitle className="break-words pr-0">{entry.name}</SheetTitle>
          <p className="text-xs text-muted-foreground">Redigera matlogg</p>
        </div>

        {/* Meal type */}
        <div className="px-5 mb-4">
          <p className="text-sm font-medium mb-2">Måltid</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {MEAL_OPTIONS.map((m) => (
              <button
                key={m.value}
                aria-pressed={selectedMeal === m.value}
                onClick={() => setSelectedMeal(m.value)}
                className={cn(
                  'min-h-[44px] py-2 rounded-xl text-sm font-medium border-2 transition-all',
                  selectedMeal === m.value
                    ? 'border-brand bg-brand-soft text-foreground'
                    : 'border-border bg-card',
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Amount */}
        <div className="px-5 mb-4">
          {!isRecipe && <label className="mb-3 block text-sm font-medium">
            Enhet
            <select value={unit} disabled={loadingServing} className="ml-2 min-h-[44px] rounded-xl border border-input bg-background px-2"
              onChange={(event) => {
                const nextUnit = event.target.value;
                const weight = scaledNutrition.weight_g ?? 0;
                setAmount(nextUnit === 'g' || nextUnit === 'ml' ? weight : weight / gramsPerPortion);
                setUnit(nextUnit);
              }}>
              <option value="g">gram</option>
              {entry.unit === 'ml' && <option value="ml">ml</option>}
              <option value="serving">portioner</option>
              {entry.unit === 'piece' && <option value="piece">styck</option>}
            </select>
          </label>}
          <p className="mb-2 text-sm font-medium">Mängd ({unitLabel})</p>
          <div className="flex items-center gap-3">
            <button
              aria-label="Minska mängden" disabled={isRecipe && amount <= step}
              onClick={() => adjustAmount(-step)}
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted tap-scale"
            >
              <Minus className="h-5 w-5" />
            </button>
            <div className="flex-1 text-center">
              <input
                aria-label={`Mängd i ${unitLabel}`}
                type="number"
                step="any"
                min="0"
                value={amount || ''}
                onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                className="min-h-[44px] w-full text-center text-2xl font-medium bg-transparent rounded-lg"
              />
              {scaledNutrition.weight_g != null && <p className="text-xs text-muted-foreground">
                {scaledNutrition.weight_g.toLocaleString('sv-SE')} g
              </p>}
            </div>
            <button
              aria-label="Öka mängden"
              onClick={() => adjustAmount(step)}
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted tap-scale"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="mb-4 px-5">
          <PortionPresets disabled={loadingServing} selected={isWeight ? 0 : amount} onSelect={(nextAmount) => {
            setUnit(isRecipe ? 'portioner' : 'serving');
            setAmount(nextAmount);
          }} />
        </div>

        {/* Nutrition summary */}
        <div className="mx-5 mb-4 rounded-2xl bg-muted p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium">Näringsvärden</span>

          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            <div>
              <p className="text-xs text-muted-foreground">kcal</p>
              <p className="font-bold">{Math.round(scaledNutrition.kcal)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">protein</p>
              <p className="font-bold">{Math.round(scaledNutrition.protein_g)} g</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">kolh.</p>
              <p className="font-bold">{Math.round(scaledNutrition.carbohydrate_g)} g</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">fett</p>
              <p className="font-bold">{Math.round(scaledNutrition.fat_g)} g</p>
            </div>
          </div>
        </div>

        {!pointsPaused && <div className="px-5 mb-4">
          <div className="flex items-center justify-between">
            <span className="text-base font-semibold">Poäng</span>
            <span className="text-3xl font-light text-brand" aria-live="polite">{formatPoints(scaledNutrition.points)}</span>
          </div>
        </div>}

        {/* Save as favorite meal */}
        {showSaveMeal ? (
          <div className="mx-5 mb-4 rounded-3xl bg-card shadow-card p-4 space-y-3 animate-scale-in">
            <p className="text-sm font-medium">Spara måltid</p>
            <Input
              value={mealName}
              onChange={(e) => setMealName(e.target.value)}
              placeholder="t.ex. Min vanliga frukost"
              className="h-12 rounded-xl"
              autoFocus
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {MEAL_OPTIONS.map((m) => (
                <button
                  key={m.value}
                  onClick={() => setMealTypeForSave(m.value)}
                  className={cn(
                    'min-h-[44px] py-2 rounded-xl text-xs font-medium border-2 transition-all',
                    mealTypeForSave === m.value
                      ? 'border-brand bg-brand-soft text-foreground'
                      : 'border-border bg-card',
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSaveAsMeal} disabled={saving || deleting || !mealName.trim() || !validAmount} className="flex-1 rounded-xl">
                {saving ? 'Sparar...' : 'Spara'}
              </Button>
              <Button variant="outline" onClick={() => setShowSaveMeal(false)} className="rounded-xl">
                Avbryt
              </Button>
            </div>
          </div>
        ) : null}

        {/* Action buttons */}
        <div className="px-5 pb-8 safe-bottom space-y-2">
          <button
            onClick={handleSave}
            disabled={saving || deleting || !validAmount}
            className="w-full h-14 rounded-2xl bg-primary text-primary-foreground font-semibold text-base flex items-center justify-center gap-2 tap-scale disabled:opacity-50"
          >
            {saving ? (
              <div className="h-5 w-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Check className="h-5 w-5" />
                Spara ändringar
              </>
            )}
          </button>

          {!showSaveMeal && (
            <button
              onClick={() => setShowSaveMeal(true)}
              className="w-full h-12 rounded-3xl bg-card shadow-card font-medium text-sm flex items-center justify-center gap-2 tap-scale"
            >
              <Bookmark className="h-4 w-4" />
              Spara måltid
            </button>
          )}

          <button
            onClick={handleDelete}
            disabled={saving || deleting}
            className="w-full h-12 rounded-2xl bg-destructive/10 text-destructive font-medium text-sm flex items-center justify-center gap-2 tap-scale disabled:opacity-50"
          >
            {deleting ? (
              <div className="h-4 w-4 border-2 border-destructive border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Trash2 className="h-4 w-4" />
                Ta bort
              </>
            )}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
