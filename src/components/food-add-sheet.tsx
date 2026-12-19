
import { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/auth-provider';
import { usePointEngineConfig } from '@/hooks/use-daily-data';
import { formatPoints } from '@/lib/points';
import type { MealType } from '@/lib/types';
import { Minus, Plus, Check, Star, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { FOOD_LOG_CHANGED } from '@/components/food/undo';
import { cn } from '@/lib/utils';
import { MEALS, createLogWriteId, formatLogContext, type LogContext } from '@/lib/log-context';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { foodLogAmounts, foodLogPoints, nutrientLabel, portionGrams, type LogFood, type LogNutrition } from '@/lib/food-log';
import { FavoriteButton, type useFoodFavorites } from '@/components/food/favorites';
import { PortionPresets } from '@/components/food/portion-presets';
import { usePointsPause } from '@/components/safety/use-points-pause';

type Origin = { image?: boolean; source: string; license: string | null; source_url: string | null };
const sourceNames: Record<string, string> = {
  openfoodfacts: 'Open Food Facts', dabas: 'Dabas', validoo: 'GS1 Validoo', livsmedelsverket: 'Livsmedelsverket',
};

function FoodOrigins({ food }: { food: LogFood }) {
  const [origins, setOrigins] = useState<Origin[] | null>(null);
  useEffect(() => {
    let active = true;
    const off = { image: true, source: 'openfoodfacts', license: 'ODbL 1.0',
      source_url: food.barcode ? 'https://world.openfoodfacts.org/product/' + encodeURIComponent(food.barcode) : 'https://world.openfoodfacts.org/' };
    if (food.id.startsWith('off_')) {
      setOrigins([off]);
      return;
    }
    void supabase.from('foods').select('field_sources, source:food_sources(slug,name,license,homepage_url)')
      .eq('id', food.id).maybeSingle().then(({ data }) => {
        if (!active) return;
        const records = data?.field_sources?.records;
        const source = Array.isArray(data?.source) ? data.source[0] : data?.source;
        if (Array.isArray(records) && records.length) setOrigins(records.map((record: Origin, i: number) => ({
          ...record, image: data?.field_sources?.image_url === i,
        })));
        else if (source?.slug === 'open_food_facts') setOrigins([off]);
        else setOrigins(source ? [{ source: source.slug === 'livsmedelsverket' ? source.slug : source.name,
          license: source.license, source_url: source.homepage_url }] : []);
      });
    return () => { active = false; };
  }, [food.id, food.barcode]);

  if (!origins) return null;
  return <div className="mt-1 text-xs text-muted-foreground">
    {!origins.length && 'Okänd källa'}
    {origins.map(({ source, source_url, license, image }, i) => {
      const name = sourceNames[source] ?? source;
      return <p key={i}>Källa {source_url && /^https?:\/\//i.test(source_url)
        ? <a className="underline" href={source_url} target="_blank" rel="noreferrer">{name}</a> : name}
        {source === 'openfoodfacts' ? <>, <a className="underline" href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>
          {' och '}<a className="underline" href="https://opendatacommons.org/licenses/dbcl/1-0/">DbCL 1.0</a>
          {image && food.image_url && <>, bild <a className="underline" href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a></>}
        </> : source === 'livsmedelsverket' ? <>, <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
          {food.source_version ? ', version ' + food.source_version : ', version saknas'}</> : license && ', ' + license}
      </p>;
    })}
  </div>;
}

interface FoodAddSheetProps {
  food: LogFood;
  context: LogContext;
  favorites?: ReturnType<typeof useFoodFavorites>;
  onClose: () => void;
  onAdded: (context: LogContext) => void;
}

const UNITS = [
  { key: 'g', label: 'gram', defaultAmount: 100 },
  { key: 'serving', label: 'portioner', defaultAmount: 1 },
  { key: 'ml', label: 'ml', defaultAmount: 100 },
  { key: 'piece', label: 'styck', defaultAmount: 1 },
];

export function FoodAddSheet({ food, context, favorites, onClose, onAdded }: FoodAddSheetProps) {
  const { user } = useAuth();
  const { config, engineVersionId } = usePointEngineConfig();
  const { pointsPaused } = usePointsPause();
  const [unit, setUnit] = useState('g');
  const [amount, setAmount] = useState(100);
  const [selectedMeal, setSelectedMeal] = useState<MealType>(context.meal);
  const [saving, setSaving] = useState(false);
  const [savingFavorite, setSavingFavorite] = useState(false);
  const [catalogId, setCatalogId] = useState(food.id.startsWith('off_') ? null : food.id);
  const [nutritionError, setNutritionError] = useState(false);
  const destination = { date: context.date, meal: selectedMeal };
  const returnFocus = useRef<HTMLElement | null>(null);
  const importedIds = useRef<{ food: string; nutrition: string } | null>(null);
  const diaryId = useRef<string | null>(null);

  const [nutrition, setNutrition] = useState<LogNutrition | null>(food.nutrition ?? null);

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

  const gramsPerPortion = portionGrams(food);
  const weightG = amount * (unit === 'serving' ? gramsPerPortion : unit === 'piece' ? 60 : 1);
  const calculatedPoints = useMemo(() =>
    foodLogPoints(nutrition, weightG, food.zero_point, food.manual_points ?? null, config ?? undefined),
    [nutrition, weightG, food.zero_point, food.manual_points, config],
  );
  const calculatedNutrition = foodLogAmounts(nutrition, weightG);
  const validAmount = Number.isFinite(amount) && amount > 0;
  const canAdd = validAmount && calculatedPoints != null;

  const ensureCatalogFood = async () => {
    if (catalogId) return catalogId;
    if (!user || !nutrition) throw new Error('Kunde inte läsa varan');

    if (food.barcode) {
      const { data: existing, error } = await supabase.from('foods')
        .select('id, food_nutrition!inner(id)').eq('barcode', food.barcode).limit(1).maybeSingle();
      if (error) throw new Error('Kunde inte kontrollera om varan redan finns');
      if (existing) {
        setCatalogId(existing.id);
        return existing.id as string;
      }
    }

    importedIds.current ??= { food: createLogWriteId(), nutrition: createLogWriteId() };
    const ids = importedIds.current;
    // External products keep their source and provenance; no zero-point category is assigned automatically.
    const { data: source } = await supabase.from('food_sources').select('id').eq('slug', 'open_food_facts').maybeSingle();
    const { error: foodError } = await supabase.from('foods').upsert({
      id: ids.food,
      name: food.name,
      brand: food.brand,
      barcode: food.barcode,
      package_size: food.package_size,
      image_url: food.image_url,
      status: 'imported',
      zero_point: false,
      created_by: user.id,
      source_id: source?.id ?? null,
      source_version: food.source_version ?? null,
      source_fetched_at: food.source_fetched_at ?? null,
      serving_size_g: food.serving_size_g ?? null,
      serving_description: food.serving_description ?? null,
    }, { ignoreDuplicates: true });
    if (foodError) throw new Error('Kunde inte spara varan');

    const { error: nutritionError } = await supabase.from('food_nutrition').upsert({
      kcal: nutrition.kcal, protein_g: nutrition.protein_g, carbohydrate_g: nutrition.carbohydrate_g,
      sugar_g: nutrition.sugar_g, fat_g: nutrition.fat_g, saturated_fat_g: nutrition.saturated_fat_g,
      fiber_g: nutrition.fiber_g, sodium_mg: nutrition.sodium_mg, per_amount: nutrition.per_amount, unit: nutrition.unit,
      added_sugar_g: nutrition.added_sugar_g ?? null, salt_g: nutrition.salt_g ?? null,
      id: ids.nutrition,
      food_id: ids.food,
    }, { ignoreDuplicates: true });
    if (nutritionError) throw new Error('Kunde inte spara varans näringsvärden. Försök igen.');
    setCatalogId(ids.food);
    return ids.food;
  };

  const handleExternalFavorite = async () => {
    if (!favorites?.rows || saving || savingFavorite || calculatedPoints == null) return;
    setSavingFavorite(true);
    try {
      const id = await ensureCatalogFood();
      await favorites.toggle({ column: 'food_id', id }, food.name);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Kunde inte spara favoriten');
    } finally {
      setSavingFavorite(false);
    }
  };

  const handleAdd = async () => {
    if (!user || !nutrition || !canAdd || calculatedNutrition.kcal == null || saving || savingFavorite) return;
    setSaving(true);
    try {
      const foodId = await ensureCatalogFood();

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
        protein_g: calculatedNutrition.protein_g ?? 0,
        carbohydrate_g: calculatedNutrition.carbohydrate_g ?? 0,
        fat_g: calculatedNutrition.fat_g ?? 0,
        fiber_g: calculatedNutrition.fiber_g ?? 0,
        points: calculatedPoints,
        engine_version_id: engineVersionId,
        nutrition_snapshot: { ...nutrition, serving_size_g: gramsPerPortion },
        logged_at: destination.date,
      }, { ignoreDuplicates: true });
      if (error) throw new Error('Kunde inte lägga till varan i dagboken');
      window.dispatchEvent(new Event(FOOD_LOG_CHANGED));
      onAdded(destination);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Kunde inte lägga till varan i dagboken');
    } finally {
      setSaving(false);
    }
  };

  const adjustAmount = (delta: number) => {
    setAmount((a) => Math.max(delta % 1 ? 0.25 : 1, a + delta));
  };

  return (
    <Sheet open onOpenChange={(open) => { if (!open && !saving && !savingFavorite) onClose(); }}>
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
          <div className="flex items-center justify-between gap-2">
            <SheetTitle className="break-words pr-0">{food.name}</SheetTitle>
            {favorites && catalogId && (
              <FavoriteButton favorites={favorites} target={{ column: 'food_id', id: catalogId }} name={food.name} />
            )}
            {favorites?.rows && !catalogId && food.barcode && calculatedPoints != null && (
              <button type="button" aria-label={`Favoritmarkera ${food.name}`} aria-pressed={false}
                disabled={saving || savingFavorite} onClick={() => void handleExternalFavorite()}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-brand hover:bg-muted">
                <Star className="h-5 w-5" />
              </button>
            )}
          </div>
          {food.brand && <p className="text-sm text-muted-foreground">{food.brand}</p>}
          <FoodOrigins key={food.id} food={food} />
          {food.package_size && <p className="text-xs text-muted-foreground">{food.package_size}</p>}
        </div>

        {!pointsPaused && food.zero_point && calculatedPoints === 0 && (
          <div className="mx-5 mb-3 rounded-xl bg-brand-soft p-3 flex items-center gap-2">
            <Check className="h-4 w-4 text-brand" />
            <span className="text-sm font-medium text-brand">Mat med nollpoäng</span>
          </div>
        )}

        {!pointsPaused && food.status === 'estimated' && calculatedPoints != null && (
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
                onClick={() => { setUnit(u.key); setAmount(u.defaultAmount); }}
                className={cn(
                  'min-h-[44px] py-2 rounded-xl text-sm font-medium border-2 transition-all',
                  unit === u.key
                    ? 'border-brand bg-brand-soft text-foreground'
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
              onClick={() => adjustAmount(unit === 'g' || unit === 'ml' ? -25 : -0.5)}
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted tap-scale"
            >
              <Minus className="h-5 w-5" />
            </button>
            <div className="flex-1 text-center">
              <input
                aria-label={`Mängd i ${UNITS.find((choice) => choice.key === unit)?.label}`}
                type="number"
                step="any"
                min="0"
                value={amount || ''}
                onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                className="min-h-[44px] w-full text-center text-2xl font-medium bg-transparent rounded-lg"
              />
              <p className="text-xs text-muted-foreground">
                {weightG.toLocaleString('sv-SE')} g{unit === 'piece' && ' uppskattat'}
              </p>
            </div>
            <button
              aria-label="Öka mängden"
              onClick={() => adjustAmount(unit === 'g' || unit === 'ml' ? 25 : 0.5)}
              className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted tap-scale"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="mb-4 px-5">
          <PortionPresets selected={unit === 'serving' ? amount : 0}
            onSelect={(portion) => { setUnit('serving'); setAmount(portion); }} />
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
                  'min-h-[44px] py-2 rounded-xl text-sm font-medium border-2 transition-all',
                  selectedMeal === value
                    ? 'border-brand bg-brand-soft text-foreground'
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
              <p className="font-bold">{nutrientLabel(calculatedNutrition.kcal, '')}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">protein</p>
              <p className="font-bold">{nutrientLabel(calculatedNutrition.protein_g, 'g')}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">kolh.</p>
              <p className="font-bold">{nutrientLabel(calculatedNutrition.carbohydrate_g, 'g')}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">fett</p>
              <p className="font-bold">{nutrientLabel(calculatedNutrition.fat_g, 'g')}</p>
            </div>
          </div>
        </div>

        {/* Points + Add button */}
        <div className="px-5">
          {!pointsPaused && <div className="flex items-center justify-between mb-3" aria-live="polite">
            <span className="text-base font-semibold">Poäng</span>
            <span className="text-3xl font-light text-brand">{calculatedPoints == null ? 'Okänt' : formatPoints(calculatedPoints)}</span>
          </div>}
          <p className="mb-3 text-sm font-medium">{formatLogContext(destination)}</p>
          {nutrition && calculatedNutrition.kcal == null && (
            <p className="mb-3 text-sm text-muted-foreground" role="status">Varans energivärde är okänt.</p>
          )}
          {!nutrition && (
            <p className="mb-3 text-sm text-muted-foreground" role="status">
              {nutritionError ? 'Kunde inte läsa varans näringsvärden.' : 'Läser näringsvärden…'}
            </p>
          )}
          <button
            onClick={handleAdd}
            disabled={saving || savingFavorite || !canAdd}
            aria-label="Lägg till i dagboken"
            className="w-full h-14 rounded-2xl bg-primary text-primary-foreground font-semibold text-base flex items-center justify-center gap-2 tap-scale disabled:opacity-50"
          >
            {saving ? (
              <div className="h-5 w-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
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
