
import { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/auth-provider';
import { usePointEngineConfig } from '@/hooks/use-daily-data';
import { calculatePointsFromNutrition, formatPoints } from '@/lib/points';
import type { FoodSearchResult, MealType } from '@/lib/types';
import { Minus, Plus, Check, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { MEALS, createLogWriteId, formatLogContext, type LogContext } from '@/lib/log-context';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';

interface FoodAddSheetProps {
  food: FoodSearchResult;
  context: LogContext;
  onClose: () => void;
  onAdded: (context: LogContext) => void;
}

const UNITS = [
  { key: 'g', label: 'gram', defaultAmount: 100 },
  { key: 'serving', label: 'portioner', defaultAmount: 1 },
  { key: 'ml', label: 'ml', defaultAmount: 100 },
  { key: 'piece', label: 'styck', defaultAmount: 1 },
];

export function FoodAddSheet({ food, context, onClose, onAdded }: FoodAddSheetProps) {
  const { user } = useAuth();
  const { config } = usePointEngineConfig();
  const [unit, setUnit] = useState('g');
  const [amount, setAmount] = useState(100);
  const [selectedMeal, setSelectedMeal] = useState<MealType>(context.meal);
  const [saving, setSaving] = useState(false);
  const [nutritionError, setNutritionError] = useState(false);
  const destination = { date: context.date, meal: selectedMeal };
  const returnFocus = useRef<HTMLElement | null>(null);
  const importedIds = useRef<{ food: string; nutrition: string } | null>(null);
  const diaryId = useRef<string | null>(null);

  // Fetch full nutrition for this food
  const [nutrition, setNutrition] = useState<{
    kcal: number; protein_g: number; carbohydrate_g: number; sugar_g: number;
    fat_g: number; saturated_fat_g: number; fiber_g: number; sodium_mg: number;
    per_amount: number; unit: string;
  } | null>(null);

  useEffect(() => {
    if (food.nutrition) {
      setNutrition(food.nutrition);
      return;
    }
    let active = true;
    supabase
      .from('food_nutrition')
      .select('*')
      .eq('food_id', food.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !data) setNutritionError(true);
        else setNutrition(data as typeof nutrition);
      });
    return () => { active = false; };
  }, [food.id, food.nutrition]);

  // When unit changes, set default amount
  useEffect(() => {
    const u = UNITS.find((u) => u.key === unit);
    if (u) setAmount(u.defaultAmount);
  }, [unit]);

  const weightG = useMemo(() => {
    if (unit === 'g' || unit === 'ml') return amount;
    if (unit === 'serving' && food.serving_description) {
      return amount * (food.serving_description.includes('g')
        ? parseFloat(food.serving_description) || 100
        : 100);
    }
    if (unit === 'piece') return amount * 60; // estimate ~60g per piece
    return amount * 100;
  }, [unit, amount, food.serving_description]);

  const calculatedPoints = useMemo(() => {
    if (food.zero_point) return 0;
    if (!nutrition) return 0;
    return calculatePointsFromNutrition(
      {
        id: '',
        food_id: food.id,
        kcal: nutrition.kcal,
        protein_g: nutrition.protein_g,
        carbohydrate_g: nutrition.carbohydrate_g,
        sugar_g: nutrition.sugar_g,
        fat_g: nutrition.fat_g,
        saturated_fat_g: nutrition.saturated_fat_g,
        fiber_g: nutrition.fiber_g,
        sodium_mg: nutrition.sodium_mg,
        salt_g: 0,
        per_amount: nutrition.per_amount,
        unit: nutrition.unit,
      },
      weightG,
      food.zero_point,
      null,
      config || undefined,
    );
  }, [nutrition, weightG, food, config]);

  const calculatedNutrition = useMemo(() => {
    if (!nutrition) return { kcal: 0, protein: 0, carbs: 0, fat: 0 };
    const factor = weightG / (nutrition.per_amount || 100);
    return {
      kcal: Math.round(nutrition.kcal * factor),
      protein: Math.round(nutrition.protein_g * factor),
      carbs: Math.round(nutrition.carbohydrate_g * factor),
      fat: Math.round(nutrition.fat_g * factor),
    };
  }, [nutrition, weightG]);

  const handleAdd = async () => {
    if (!user || !nutrition || !Number.isFinite(amount) || amount <= 0 || saving) return;
    setSaving(true);
    try {
      let foodId = food.id;
      if (foodId.startsWith('off_')) {
        const { data: existing, error: lookupError } = food.barcode
          ? await supabase.from('foods').select('id, food_nutrition!inner(id)').eq('barcode', food.barcode).limit(1).maybeSingle()
          : { data: null, error: null };
        if (lookupError) throw new Error('Kunde inte kontrollera om varan redan finns');
        if (existing) {
          foodId = existing.id;
        } else {
          importedIds.current ??= { food: createLogWriteId(), nutrition: createLogWriteId() };
          foodId = importedIds.current.food;
          const { error: foodError } = await supabase.from('foods').upsert({
            id: foodId,
            name: food.name,
            brand: food.brand,
            barcode: food.barcode,
            package_size: food.package_size,
            image_url: food.image_url,
            status: 'user_created',
            zero_point: false,
            created_by: user.id,
          }, { ignoreDuplicates: true });
          if (foodError) throw new Error('Kunde inte spara varan');

          const { error: nutritionError } = await supabase.from('food_nutrition').upsert({
            ...nutrition,
            id: importedIds.current.nutrition,
            food_id: foodId,
          }, { ignoreDuplicates: true });
          if (nutritionError) throw new Error('Kunde inte spara varans näringsvärden. Försök igen.');
        }
      }

      const { data: engineVersion } = await supabase
        .from('point_engine_versions')
        .select('id')
        .eq('is_active', true)
        .maybeSingle();

      diaryId.current ??= createLogWriteId();
      const { error } = await supabase.from('food_log').upsert({
        id: diaryId.current,
        user_id: user.id,
        food_id: foodId,
        name: food.name,
        meal_type: destination.meal,
        quantity: amount,
        unit,
        weight_g: weightG,
        kcal: calculatedNutrition.kcal,
        protein_g: calculatedNutrition.protein,
        carbohydrate_g: calculatedNutrition.carbs,
        fat_g: calculatedNutrition.fat,
        fiber_g: Math.round(nutrition.fiber_g * (weightG / (nutrition.per_amount || 100))),
        points: calculatedPoints,
        engine_version_id: engineVersion?.id || null,
        nutrition_snapshot: nutrition,
        logged_at: destination.date,
      }, { ignoreDuplicates: true });
      if (error) throw new Error('Kunde inte lägga till varan i dagboken');
      onAdded(destination);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Kunde inte lägga till varan i dagboken');
    } finally {
      setSaving(false);
    }
  };

  const adjustAmount = (delta: number) => {
    setAmount((a) => Math.max(1, Math.round((a + delta) * 10) / 10));
  };

  return (
    <Sheet open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <SheetContent side="bottom" aria-describedby={undefined}
        className="mx-auto max-h-[90dvh] max-w-md overflow-y-auto rounded-t-3xl px-0 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        onOpenAutoFocus={() => {
          returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocus.current?.focus();
        }}>
        <div className="px-5 pb-3 pr-16">
          <SheetTitle>{food.name}</SheetTitle>
          {food.brand && <p className="text-sm text-muted-foreground">{food.brand}</p>}
          {food.package_size && <p className="text-xs text-muted-foreground">{food.package_size}</p>}
        </div>

        {food.zero_point && (
          <div className="mx-5 mb-3 rounded-xl bg-primary-lighter p-3 flex items-center gap-2">
            <Check className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium text-primary">Mat med nollpoäng</span>
          </div>
        )}

        {food.status === 'estimated' && (
          <div className="mx-5 mb-3 rounded-xl bg-warning/10 p-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-warning" />
            <span className="text-sm text-warning">Poängen baseras delvis på uppskattade värden.</span>
          </div>
        )}

        {/* Unit selector */}
        <div className="px-5 mb-4">
          <p className="text-sm font-medium mb-2">Enhet</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {UNITS.map((u) => (
              <button
                key={u.key}
                aria-pressed={unit === u.key}
                onClick={() => setUnit(u.key)}
                className={cn(
                  'min-h-11 py-2 rounded-xl text-sm font-medium border-2 transition-all',
                  unit === u.key
                    ? 'border-primary bg-primary text-white'
                    : 'border-border bg-card',
                )}
              >
                {u.label}
              </button>
            ))}
          </div>
        </div>

        {/* Amount */}
        <div className="px-5 mb-4">
          <p className="text-sm font-medium mb-2">Mängd</p>
          <div className="flex items-center gap-3">
            <button
              aria-label="Minska mängden"
              onClick={() => adjustAmount(unit === 'g' || unit === 'ml' ? -25 : -1)}
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted tap-scale"
            >
              <Minus className="h-5 w-5" />
            </button>
            <div className="flex-1 text-center">
              <input
                aria-label="Mängd"
                type="number"
                step="any"
                min="0"
                value={amount}
                onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                className="min-h-11 w-full text-center text-2xl font-bold bg-transparent outline-none"
              />
              <p className="text-xs text-muted-foreground">
                {unit === 'g' || unit === 'ml' ? `${weightG} g` : unit === 'serving' ? `${weightG} g` : `${weightG} g uppskattat`}
              </p>
            </div>
            <button
              aria-label="Öka mängden"
              onClick={() => adjustAmount(unit === 'g' || unit === 'ml' ? 25 : 1)}
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted tap-scale"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Meal type */}
        <div className="px-5 mb-4">
          <p className="text-sm font-medium mb-2">Måltid</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(Object.entries(MEALS) as [MealType, string][]).map(([value, label]) => (
              <button
                key={value}
                aria-pressed={selectedMeal === value}
                onClick={() => setSelectedMeal(value)}
                className={cn(
                  'min-h-11 py-2 rounded-xl text-sm font-medium border-2 transition-all',
                  selectedMeal === value
                    ? 'border-primary bg-primary text-white'
                    : 'border-border bg-card',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Nutrition summary */}
        <div className="mx-5 mb-4 rounded-2xl bg-muted p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium">Näringsvärden</span>
            <span className="text-xs text-muted-foreground">per {weightG} g</span>
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            <div>
              <p className="text-xs text-muted-foreground">kcal</p>
              <p className="font-bold">{calculatedNutrition.kcal}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">protein</p>
              <p className="font-bold">{calculatedNutrition.protein} g</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">kolh.</p>
              <p className="font-bold">{calculatedNutrition.carbs} g</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">fett</p>
              <p className="font-bold">{calculatedNutrition.fat} g</p>
            </div>
          </div>
        </div>

        {/* Points + Add button */}
        <div className="px-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-base font-semibold">Poäng</span>
            <span className="text-3xl font-bold text-primary">{formatPoints(calculatedPoints)}</span>
          </div>
          <p className="mb-3 text-sm font-medium">{formatLogContext(destination)}</p>
          {!nutrition && (
            <p className="mb-3 text-sm text-muted-foreground" role="status">
              {nutritionError ? 'Kunde inte läsa varans näringsvärden.' : 'Läser näringsvärden…'}
            </p>
          )}
          <button
            onClick={handleAdd}
            disabled={saving || !nutrition || amount <= 0}
            aria-label="Lägg till i dagboken"
            className="w-full h-14 rounded-2xl bg-primary text-white font-semibold text-base flex items-center justify-center gap-2 tap-scale disabled:opacity-50"
          >
            {saving ? (
              <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Plus className="h-5 w-5" />
                Lägg till
              </>
            )}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
