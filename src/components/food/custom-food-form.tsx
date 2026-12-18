import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Camera, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/auth-provider';
import { usePointEngineConfig } from '@/hooks/use-daily-data';
import { foodLogAmounts, foodLogPoints, type LogNutrition } from '@/lib/food-log';
import { formatPoints } from '@/lib/points';
import { createLogWriteId, formatLogContext, withLogContext, type LogContext } from '@/lib/log-context';
import { useRouter } from '@/lib/navigation';
import { compressFoodImage, uploadFoodImage } from '@/lib/food-image';

type NutrientKey = 'kcal' | 'fat_g' | 'saturated_fat_g' | 'carbohydrate_g' | 'sugar_g' | 'fiber_g' | 'protein_g' | 'salt_g';

export const CUSTOM_NUTRIENTS: readonly { key: NutrientKey; label: string; required?: boolean }[] = [
  { key: 'kcal', label: 'Energi (kcal)', required: true },
  { key: 'fat_g', label: 'Fett (g)' },
  { key: 'saturated_fat_g', label: 'varav mättat (g)' },
  { key: 'carbohydrate_g', label: 'Kolhydrater (g)' },
  { key: 'sugar_g', label: 'varav socker (g)', required: true },
  { key: 'fiber_g', label: 'Fiber (g)' },
  { key: 'protein_g', label: 'Protein (g)' },
  { key: 'salt_g', label: 'Salt (g)' },
];
export const parseAmount = (value: string) => value.trim() ? Number(value.replace(',', '.')) : null;

/** Per-100 g nutrition from the form, or an error text when a value is missing or implausible. */
export function customNutrition(values: Partial<Record<NutrientKey, string>>): { nutrition: LogNutrition } | { error: string } {
  const n = Object.fromEntries(CUSTOM_NUTRIENTS.map(({ key }) => [key, parseAmount(values[key] ?? '')])) as Record<NutrientKey, number | null>;
  if (CUSTOM_NUTRIENTS.some(({ key, required }) => (n[key] == null && required) || (n[key] != null && (!Number.isFinite(n[key]) || n[key]! < 0)))) {
    return { error: 'Fyll i energi och socker. Använd siffror, till exempel 2,7.' };
  }
  const grams = ['fat_g', 'saturated_fat_g', 'carbohydrate_g', 'sugar_g', 'fiber_g', 'protein_g', 'salt_g'] as const;
  if (n.kcal! > 900 || grams.some((key) => (n[key] ?? 0) > 100) || (n.fat_g ?? 0) + (n.carbohydrate_g ?? 0) + (n.protein_g ?? 0) > 101) {
    return { error: 'Något värde är för högt för 100 g. Kontrollera att du läst av kolumnen per 100 g.' };
  }
  if ((n.carbohydrate_g != null && (n.sugar_g ?? 0) > n.carbohydrate_g + 0.5) || (n.fat_g != null && (n.saturated_fat_g ?? 0) > n.fat_g + 0.5)) {
    return { error: 'Socker kan inte vara mer än kolhydrater, och mättat fett inte mer än fett.' };
  }
  return {
    nutrition: {
      kcal: n.kcal, protein_g: n.protein_g, carbohydrate_g: n.carbohydrate_g, sugar_g: n.sugar_g,
      fat_g: n.fat_g, saturated_fat_g: n.saturated_fat_g, fiber_g: n.fiber_g,
      salt_g: n.salt_g, sodium_mg: n.salt_g == null ? null : Math.round(n.salt_g * 400),
      per_amount: 100, unit: 'g', added_sugar_g: null,
    },
  };
}

export function CustomFoodForm({ initialName = '', initialBarcode = '', context, heading }: {
  initialName?: string; initialBarcode?: string; context: LogContext; heading?: React.ReactNode;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { config } = usePointEngineConfig();
  const [name, setName] = useState(initialName);
  const [brand, setBrand] = useState('');
  const [barcode, setBarcode] = useState(initialBarcode);
  const [packageSize, setPackageSize] = useState('');
  const [portion, setPortion] = useState('');
  const [weight, setWeight] = useState('100');
  const [values, setValues] = useState<Partial<Record<NutrientKey, string>>>({});
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const ids = useRef<{ food: string; nutrition: string; log: string } | null>(null);
  const saved = useRef<{ food: boolean; nutrition: boolean }>({ food: false, nutrition: false });
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => { if (initialBarcode) setBarcode(initialBarcode); }, [initialBarcode]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const parsed = useMemo(() => customNutrition(values), [values]);
  const points100 = 'nutrition' in parsed ? foodLogPoints(parsed.nutrition, 100, false, null, config ?? undefined) : null;

  async function choosePhoto(file: File | undefined) {
    if (!file) return;
    try {
      const blob = await compressFoodImage(file);
      setPhoto(blob);
      setPreview(URL.createObjectURL(blob));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Kunde inte läsa bilden');
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!user || saving) return;
    const amount = parseAmount(weight);
    const portionG = parseAmount(portion);
    const code = barcode.replace(/\s/g, '');
    if ('error' in parsed) return setError(parsed.error);
    if (name.trim().length < 2) return setError('Ange varans namn.');
    if (code && !/^\d{8,14}$/.test(code)) return setError('Streckkoden ska vara 8–14 siffror.');
    if (portionG != null && (!Number.isFinite(portionG) || portionG <= 0 || portionG > 2000)) return setError('Ange portionen i gram, eller lämna fältet tomt.');
    if (amount == null || !Number.isFinite(amount) || amount <= 0 || amount > 5000) return setError('Ange hur många gram du vill logga.');
    setError('');
    setSaving(true);
    ids.current ??= { food: createLogWriteId(), nutrition: createLogWriteId(), log: createLogWriteId() };
    const { food: foodId, nutrition: nutritionId, log: logId } = ids.current;
    try {
      if (!saved.current.food) {
        const imageUrl = photo ? await uploadFoodImage(user.id, foodId, photo) : null;
        const { error: foodError } = await supabase.from('foods').insert({
          id: foodId, name: name.trim(), brand: brand.trim() || null, barcode: code || null,
          package_size: packageSize.trim() || null, image_url: imageUrl,
          serving_size_g: portionG, serving_description: portionG ? `1 portion (${portionG} g)` : null,
          status: 'user_created', zero_point: false, created_by: user.id,
        });
        if (foodError) {
          throw new Error(foodError.code === '23505' ? 'Det finns redan en vara med den streckkoden. Sök på den eller skanna den.' : foodError.message.startsWith('Du har') ? foodError.message : 'Kunde inte spara varan. Försök igen.');
        }
        saved.current.food = true;
      }
      if (!saved.current.nutrition) {
        const { error: nutritionError } = await supabase.from('food_nutrition').insert({ id: nutritionId, food_id: foodId, ...parsed.nutrition });
        if (nutritionError) throw new Error('Kunde inte spara näringsvärdena. Kontrollera värdena och försök igen.');
        saved.current.nutrition = true;
      }
      const { data: engine } = await supabase.from('point_engine_versions').select('id').eq('is_active', true).maybeSingle();
      const amounts = foodLogAmounts(parsed.nutrition, amount);
      const { error: logError } = await supabase.from('food_log').upsert({
        id: logId, user_id: user.id, food_id: foodId, name: name.trim(), meal_type: context.meal,
        quantity: amount, unit: 'g', weight_g: amount,
        kcal: amounts.kcal, protein_g: amounts.protein_g ?? 0, carbohydrate_g: amounts.carbohydrate_g ?? 0,
        fat_g: amounts.fat_g ?? 0, fiber_g: amounts.fiber_g ?? 0,
        points: foodLogPoints(parsed.nutrition, amount, false, null, config ?? undefined),
        nutrition_snapshot: parsed.nutrition, engine_version_id: engine?.id ?? null, logged_at: context.date,
      }, { ignoreDuplicates: true });
      if (logError) throw new Error('Varan sparades. Försök igen för att lägga till den i dagboken.');
      toast.success('Tack. Varan är sparad och tillagd i dagboken.');
      router.push(withLogContext('/app', context));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kunde inte spara varan');
    } finally {
      setSaving(false);
    }
  }

  const locked = saving || saved.current.food;
  return (
    <form onSubmit={save} className="space-y-5">
      {heading}
      <div className="flex items-start gap-3 rounded-2xl bg-category-nutrition-soft p-4 text-sm text-category-nutrition">
        <Users className="mt-0.5 size-5 shrink-0" />
        <p>Varan delas med alla som använder Viktio, så att fler kan hitta den. Fotografera bara förpackningen.</p>
      </div>

      <fieldset disabled={locked} className="min-w-0 space-y-3">
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => fileInput.current?.click()}
            className="relative grid size-24 shrink-0 place-items-center overflow-hidden rounded-2xl border border-dashed border-border bg-muted text-muted-foreground">
            {preview ? <img src={preview} alt="Bild på förpackningen" className="size-full object-cover" /> : <Camera className="size-7" />}
          </button>
          <div className="space-y-1 text-sm">
            <p className="font-medium">{preview ? 'Bild vald' : 'Bild på förpackningen'}</p>
            <p className="text-muted-foreground">Frivilligt. Gör varan lättare att känna igen.</p>
            {preview && <button type="button" className="inline-flex min-h-9 items-center gap-1 text-brand" onClick={() => { setPhoto(null); setPreview(null); }}><X className="size-4" />Ta bort bild</button>}
          </div>
          <input ref={fileInput} type="file" accept="image/*" capture="environment" className="hidden"
            onChange={(e) => { void choosePhoto(e.target.files?.[0]); e.target.value = ''; }} />
        </div>

        <label className="block text-sm font-medium">Namn · krävs
          <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="t.ex. Fil jordgubb 2,7 %" maxLength={120} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-medium">Märke
            <Input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="t.ex. Arla" maxLength={80} />
          </label>
          <label className="block text-sm font-medium">Förpackning
            <Input value={packageSize} onChange={(e) => setPackageSize(e.target.value)} placeholder="t.ex. 1 l" maxLength={40} />
          </label>
          <label className="block text-sm font-medium">Streckkod
            <Input inputMode="numeric" value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="13 siffror" />
          </label>
          <label className="block text-sm font-medium">Portion (g)
            <Input inputMode="decimal" value={portion} onChange={(e) => setPortion(e.target.value)} placeholder="t.ex. 250" />
          </label>
        </div>

        <div className="pt-2">
          <p className="text-sm font-semibold">Näringsvärde per 100 g</p>
          <p className="text-sm text-muted-foreground">Läs av kolumnen för 100 g på förpackningen. Skriv 0 om värdet är 0. Fält med * krävs.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {CUSTOM_NUTRIENTS.map(({ key, label, required }) => (
            <label key={key} className={`text-sm font-medium ${label.startsWith('varav') ? 'pl-3' : ''}`}>
              {label}{required && ' *'}
              <Input inputMode="decimal" required={required} value={values[key] ?? ''}
                onChange={(e) => setValues((current) => ({ ...current, [key]: e.target.value }))} />
            </label>
          ))}
        </div>
        {points100 != null && <p className="rounded-xl bg-muted px-3 py-2 text-sm">Blir {formatPoints(points100)} poäng per 100 g</p>}

        <label className="block text-sm font-medium">Mängd att logga (g)
          <Input inputMode="decimal" required value={weight} onChange={(e) => setWeight(e.target.value)} />
        </label>
      </fieldset>

      <p className="text-sm font-medium">{formatLogContext(context)}</p>
      {error && <p role="alert" className="text-sm text-warning">{error}</p>}
      <Button type="submit" disabled={saving} className="min-h-12 w-full rounded-xl">
        {saving ? 'Sparar…' : saved.current.food ? 'Försök lägga till igen' : 'Spara vara och lägg till'}
      </Button>
    </form>
  );
}
