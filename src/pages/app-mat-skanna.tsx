
import { useState, useRef, useEffect, useCallback, type FormEvent } from 'react';
import { useRouter, useSearchParams } from '@/lib/navigation';
import { Capacitor } from '@capacitor/core';
import { CapacitorBarcodeScanner, CapacitorBarcodeScannerTypeHint } from '@capacitor/barcode-scanner';
import { supabase } from '@/lib/supabase/client';
import { usePointEngineConfig } from '@/hooks/use-daily-data';
import { calculatePointsFromNutrition, calculatePointsPer100g } from '@/lib/points';
import type { FoodSearchResult } from '@/lib/types';
import { X, Loader2, AlertCircle, Keyboard } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { createLogWriteId, formatLogContext, readLogContext, withLogContext } from '@/lib/log-context';
import { useAuth } from '@/components/providers/auth-provider';
import { FoodAddSheet } from '@/components/food-add-sheet';

const MANUAL_NUTRIENTS = [
  { key: 'kcal', label: 'Energi (kcal)', required: true },
  { key: 'sugar_g', label: 'Socker (g)', required: true },
  { key: 'protein_g', required: false, label: 'Protein (g)' },
  { key: 'carbohydrate_g', required: false, label: 'Kolhydrater (g)' },
  { key: 'fat_g', required: false, label: 'Fett (g)' },
  { key: 'saturated_fat_g', required: false, label: 'Mättat fett (g)' },
  { key: 'fiber_g', required: false, label: 'Fiber (g)' },
  { key: 'sodium_mg', required: false, label: 'Natrium (mg)' },
] as const satisfies readonly { key: string; label: string; required?: boolean }[];

const parseAmount = (value: string) => value.trim() ? Number(value.replace(',', '.')) : 0;

export default function ScannerPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const context = readLogContext(searchParams);
  const { user } = useAuth();
  const manualName = searchParams.get('name') || '';
  const openManualFood = searchParams.get('manual') === '1' || manualName !== '';
  const { config } = usePointEngineConfig();

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraGeneration = useRef(0);
  const lookupBarcode = useRef<(code: string) => void>(() => {});
  const detectIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [scanning, setScanning] = useState(false);
  const [manualMode, setManualMode] = useState(openManualFood);
  const [barcode, setBarcode] = useState('');
  const [searching, setSearching] = useState(false);
  const [foundFood, setFoundFood] = useState<FoodSearchResult | null>(null);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [showManualFood, setShowManualFood] = useState(openManualFood);
  const [lookupFailed, setLookupFailed] = useState(false);
  const [cameraError, setCameraError] = useState(false);

  // Manual food entry form
  const [manualFoodName, setManualFoodName] = useState(manualName);
  const [nutrients, setNutrients] = useState<Partial<Record<(typeof MANUAL_NUTRIENTS)[number]['key'], string>>>({});
  const [manualPackageSize, setManualPackageSize] = useState('');
  const [manualWeight, setManualWeight] = useState('100');
  const [savingManual, setSavingManual] = useState(false);
  const [manualIds, setManualIds] = useState<{ food: string; nutrition: string; log: string } | null>(null);
  const [saveError, setSaveError] = useState('');

  const stopCamera = useCallback(() => {
    cameraGeneration.current += 1;
    if (detectIntervalRef.current) clearInterval(detectIntervalRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setScanning(false);
  }, []);

  const startCamera = useCallback(async () => {
    const generation = ++cameraGeneration.current;
    setError('');
    setCameraError(false);

    // Native apps use the Capacitor scanner; WKWebView lacks BarcodeDetector.
    if (Capacitor.isNativePlatform()) {
      try {
        const { ScanResult } = await CapacitorBarcodeScanner.scanBarcode({
          hint: CapacitorBarcodeScannerTypeHint.ALL,
          scanInstructions: 'Rikta kameran mot streckkoden',
        });
        if (generation !== cameraGeneration.current) return;
        if (ScanResult) {
          setBarcode(ScanResult);
          lookupBarcode.current(ScanResult);
        } else {
          setManualMode(true);
        }
      } catch {
        if (generation !== cameraGeneration.current) return;
        setError('Kunde inte starta skannern. Använd manuell sökning.');
        setCameraError(true);
      }
      return;
    }

    if (!('BarcodeDetector' in window)) {
      setError('Streckkodsläsaren stöds inte i den här webbläsaren. Ange streckkoden manuellt.');
      setCameraError(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      if (generation !== cameraGeneration.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      if (generation !== cameraGeneration.current) return;
      setScanning(true);
      const detector = new (window as unknown as {
        BarcodeDetector: new (options: { formats: string[] }) => {
          detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]>;
        };
      }).BarcodeDetector({ formats: ['ean_13', 'ean_8', 'code_128', 'upc_a'] });
      detectIntervalRef.current = setInterval(async () => {
        if (!videoRef.current) return;
        try {
          const [match] = await detector.detect(videoRef.current);
          if (!match?.rawValue || generation !== cameraGeneration.current) return;
          stopCamera();
          setBarcode(match.rawValue);
          lookupBarcode.current(match.rawValue);
        } catch {
          // A frame may be unreadable while the camera is starting.
        }
      }, 500);
    } catch {
      if (generation !== cameraGeneration.current) return;
      stopCamera();
      setError('Kunde inte komma åt kameran. Ange streckkoden manuellt.');
      setCameraError(true);
    }
  }, [stopCamera]);

  const searchBarcode = async (code: string) => {
    setLookupFailed(false);
    setSearching(true);
    setNotFound(false);

    // Search internal database
    const { data, error: localError } = await supabase
      .from('foods')
      .select(`
        id, name, brand, image_url, package_size, barcode, zero_point, status, serving_size_g, serving_description, manual_points,
        category:food_categories(name, slug),
        nutrition:food_nutrition(*)
      `)
      .eq('barcode', code)
      .limit(1)
      .maybeSingle();

    if (data) {
      const nutrition = (data.nutrition as Record<string, number>[])?.[0];
      if (nutrition) {
        const pointsPer100g = calculatePointsPer100g(
          {
            id: '',
            food_id: data.id,
            kcal: nutrition.kcal || 0,
            protein_g: nutrition.protein_g || 0,
            carbohydrate_g: nutrition.carbohydrate_g || 0,
            sugar_g: nutrition.sugar_g || 0,
            fat_g: nutrition.fat_g || 0,
            saturated_fat_g: nutrition.saturated_fat_g || 0,
            fiber_g: nutrition.fiber_g || 0,
            sodium_mg: nutrition.sodium_mg || 0,
            salt_g: nutrition.salt_g || 0,
            per_amount: nutrition.per_amount || 100,
            unit: String(nutrition.unit || 'g'),
          },
          data.zero_point,
          data.manual_points,
          config || undefined,
        );
        const servingG = data.serving_size_g;
        setFoundFood({
          id: data.id,
          name: data.name,
          brand: data.brand,
          image_url: data.image_url,
          package_size: data.package_size,
          barcode: data.barcode,
          zero_point: data.zero_point,
          status: data.status,
          kcal: nutrition.kcal || 0,
          protein_g: nutrition.protein_g || 0,
          points_per_100g: pointsPer100g,
          points_per_serving: servingG ? pointsPer100g * (servingG / 100) : pointsPer100g,
          serving_description: data.serving_description,
        });
        setSearching(false);
        return;
      }
    }

    // Not found locally — try Open Food Facts
    try {
      const { data, error: fnError } = await supabase.functions.invoke('food-search', { body: { barcode: code } });
      if (fnError || !Array.isArray(data?.results)) throw new Error();
      if (data.results.length > 0) {
        const r = data.results[0];
        const pointsPer100g = calculatePointsPer100g(
          {
            id: '', food_id: '',
            kcal: r.kcal, protein_g: r.protein_g,
            carbohydrate_g: r.carbohydrate_g, sugar_g: r.sugar_g,
            fat_g: r.fat_g, saturated_fat_g: r.saturated_fat_g,
            fiber_g: r.fiber_g, sodium_mg: r.sodium_mg,
            salt_g: 0, per_amount: 100, unit: 'g',
          },
          false, null, config || undefined,
        );
        setFoundFood({
          id: `off_${r.barcode || r.name}`,
          name: r.name,
          brand: r.brand,
          image_url: r.image_url,
          package_size: r.package_size,
          barcode: r.barcode,
          zero_point: false,
          status: 'estimated',
          kcal: r.kcal,
          protein_g: r.protein_g,
          points_per_100g: pointsPer100g,
          points_per_serving: pointsPer100g,
          serving_description: r.serving_description,
          nutrition: {
            kcal: r.kcal, protein_g: r.protein_g, carbohydrate_g: r.carbohydrate_g, sugar_g: r.sugar_g,
            fat_g: r.fat_g, saturated_fat_g: r.saturated_fat_g, fiber_g: r.fiber_g, sodium_mg: r.sodium_mg,
            per_amount: 100, unit: 'g',
          },
        });
        setSearching(false);
        return;
      }
      if (localError) setLookupFailed(true);
    } catch {
      setLookupFailed(true);
    }

    setShowManualFood(true);
    setSearching(false);
    setNotFound(true);
  };

  useEffect(() => { lookupBarcode.current = searchBarcode; });

  useEffect(() => {
    if (openManualFood) return;
    const timer = setTimeout(() => { void startCamera(); }, 0);
    return () => {
      clearTimeout(timer);
      stopCamera();
    };
  }, [openManualFood, startCamera, stopCamera]);

  const handleManualBarcodeSearch = () => {
    if (barcode.trim().length >= 8) void searchBarcode(barcode.trim());
  };

  const handleSaveManual = async (event: FormEvent) => {
    event.preventDefault();
    if (!user || savingManual) return;
    const weight = parseAmount(manualWeight);
    const values = MANUAL_NUTRIENTS.map(({ key, required, label }) => {
      const input = nutrients[key] ?? '';
      return { key, label, value: required && !input.trim() ? NaN : parseAmount(input) };
    });
    if (!manualFoodName.trim() || !Number.isFinite(weight) || weight <= 0 ||
      values.some(({ value }) => !Number.isFinite(value) || value < 0)) {
      setSaveError('Ange namn, energi, socker och en mängd över 0 g. Använd giltiga näringsvärden.');
      return;
    }

    const ids = manualIds ?? { food: createLogWriteId(), nutrition: createLogWriteId(), log: createLogWriteId() };
    const nutrition = {
      id: ids.nutrition,
      food_id: ids.food,
      kcal: parseAmount(nutrients.kcal ?? ''),
      sugar_g: parseAmount(nutrients.sugar_g ?? ''),
      protein_g: parseAmount(nutrients.protein_g ?? ''),
      carbohydrate_g: parseAmount(nutrients.carbohydrate_g ?? ''),
      fat_g: parseAmount(nutrients.fat_g ?? ''),
      saturated_fat_g: parseAmount(nutrients.saturated_fat_g ?? ''),
      fiber_g: parseAmount(nutrients.fiber_g ?? ''),
      sodium_mg: parseAmount(nutrients.sodium_mg ?? ''),
      salt_g: 0,
      per_amount: 100,
      unit: 'g',
    };
    setManualIds(ids);
    setSaveError('');
    setSavingManual(true);

    try {
      const { error: foodError } = await supabase.from('foods').upsert({
        id: ids.food,
        name: manualFoodName.trim(),
        barcode: barcode.trim() || null,
        package_size: manualPackageSize.trim() || null,
        status: 'user_created',
        zero_point: false,
        created_by: user.id,
      }, { ignoreDuplicates: true });
      if (foodError) throw new Error('Kunde inte spara varan. Försök igen.');

      const { error: nutritionError } = await supabase.from('food_nutrition').upsert(nutrition, { ignoreDuplicates: true });
      if (nutritionError) throw new Error('Kunde inte spara näringsvärdena. Försök igen.');

      const { data: engineVersion } = await supabase
        .from('point_engine_versions')
        .select('id')
        .eq('is_active', true)
        .maybeSingle();
      const factor = weight / nutrition.per_amount;
      const { error: logError } = await supabase.from('food_log').upsert({
        id: ids.log,
        user_id: user.id,
        food_id: ids.food,
        name: manualFoodName.trim(),
        meal_type: context.meal,
        quantity: weight,
        unit: 'g',
        weight_g: weight,
        kcal: nutrition.kcal * factor,
        protein_g: nutrition.protein_g * factor,
        carbohydrate_g: nutrition.carbohydrate_g * factor,
        fat_g: nutrition.fat_g * factor,
        fiber_g: nutrition.fiber_g * factor,
        points: calculatePointsFromNutrition(nutrition, weight, false, null, config ?? undefined),
        nutrition_snapshot: nutrition,
        engine_version_id: engineVersion?.id ?? null,
        logged_at: context.date,
      }, { ignoreDuplicates: true });
      if (logError) throw new Error('Varan sparades. Försök igen för att lägga till den i dagboken.');

      toast.success('Varan har sparats och lagts till i dagboken');
      router.push(withLogContext('/app', context));
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Kunde inte lägga till varan i dagboken');
    } finally {
      setSavingManual(false);
    }
  };

  return (
    <div className="min-h-screen bg-black">
      <div className="max-w-md mx-auto relative min-h-screen">
        {/* Header */}
        <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))]">
          <button
            onClick={() => router.back()}
            aria-label="Stäng skannern"
            className="grid h-11 w-11 place-items-center rounded-xl bg-black/70 text-white"
          >
            <X className="h-5 w-5" />
          </button>
          <span className="rounded-lg bg-black/70 px-2 py-1 text-white font-medium">{showManualFood ? 'Registrera vara' : 'Skanna streckkod'}</span>
          {!showManualFood ? <button
            aria-label="Ange streckkoden manuellt"
            onClick={() => {
              stopCamera();
              setManualMode(true);
            }}
            className="grid h-11 w-11 place-items-center rounded-xl bg-black/70 text-white"
          >
            <Keyboard className="h-5 w-5" />
          </button> : <div className="w-11" />}
        </div>

        {/* Camera viewfinder */}
        {!manualMode && !showManualFood && (
          <div className="relative h-screen flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            {/* Scan frame overlay */}
            {scanning && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-72 h-44 border-2 border-white/70 rounded-2xl relative">
                  <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-primary rounded-tl-lg" />
                  <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-primary rounded-tr-lg" />
                  <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-primary rounded-bl-lg" />
                  <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-primary rounded-br-lg" />
                </div>
              </div>
            )}

            {cameraError && (
              <div className="absolute inset-0 bg-black flex flex-col items-center justify-center px-6 text-center">
                <AlertCircle className="h-12 w-12 text-white/50 mb-4" />
                <p className="text-white mb-4">{error}</p>
                <Button
                  onClick={() => {
                    setManualMode(true);
                    stopCamera();
                  }}
                  className="rounded-xl"
                >
                  Använd manuell sökning
                </Button>
              </div>
            )}

            {/* Bottom hint */}
            {scanning && !cameraError && (
              <div className="absolute bottom-24 left-0 right-0 text-center">
                <p className="text-white/80 text-sm">
                  Rikta kameran mot en streckkod
                </p>
              </div>
            )}
          </div>
        )}

        {/* Manual barcode entry */}
        {manualMode && !showManualFood && !foundFood && (
          <div className="min-h-screen bg-background px-6 pt-[calc(4.5rem+env(safe-area-inset-top))]">
            <h2 className="text-xl font-bold mb-4">Ange streckkod</h2>
            <Input
              type="text"
              inputMode="numeric"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="t.ex. 7310860030011"
              aria-label="Streckkod"
              className="h-12 rounded-xl mb-3"
            />
            <Button
              onClick={handleManualBarcodeSearch}
              disabled={barcode.length < 8 || searching}
              className="w-full h-12 rounded-xl"
            >
              {searching ? 'Söker…' : 'Sök'}
            </Button>
          </div>
        )}

        {/* Searching */}
        {searching && (
          <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-30">
            <div className="text-center">
              <Loader2 className="h-10 w-10 animate-spin text-white mx-auto mb-3" />
              <p className="text-white">Söker efter produkt...</p>
            </div>
          </div>
        )}

        {showManualFood && !searching && (
          <div className="min-h-screen bg-background px-6 pb-6 pt-[calc(4.5rem+env(safe-area-inset-top))]">
            {notFound && (
              <div className="mb-5">
                <h2 className="text-xl font-bold">{lookupFailed ? 'Kunde inte slå upp streckkoden' : 'Vi hittade inte produkten'}</h2>
                <p className="text-sm text-muted-foreground">Streckkod: {barcode}</p>
              </div>
            )}
            <form onSubmit={handleSaveManual} className="space-y-3">
              <fieldset disabled={manualIds !== null || savingManual} className="min-w-0 space-y-3">
                <label className="block text-sm font-medium">
                  Namn
                  <Input required value={manualFoodName} onChange={(event) => setManualFoodName(event.target.value)} />
                </label>
                <label className="block text-sm font-medium">
                  Förpackningsstorlek
                  <Input value={manualPackageSize} onChange={(event) => setManualPackageSize(event.target.value)} placeholder="t.ex. 500 g" />
                </label>
                <p className="pt-2 text-sm font-medium">Näringsvärden per 100 g</p>
                <p className="text-sm text-muted-foreground" id="manual-sugar-help">
                  Ange värdet för socker från förpackningen. Ange 0 om varan har 0 g socker per 100 g.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {MANUAL_NUTRIENTS.map(({ key, label, required }) => (
                    <label key={key} className="text-sm font-medium">
                      {label}{required && ' · krävs'}
                      <Input inputMode="decimal" required={required}
                        aria-describedby={key === 'sugar_g' ? 'manual-sugar-help' : undefined}
                        value={nutrients[key] ?? ''}
                        onChange={(event) => setNutrients((current) => ({ ...current, [key]: event.target.value }))} />
                    </label>
                  ))}
                </div>
                <label className="block text-sm font-medium">
                  Mängd att logga (g)
                  <Input inputMode="decimal" required value={manualWeight} onChange={(event) => setManualWeight(event.target.value)} />
                </label>
              </fieldset>
              <p className="text-sm font-medium">{formatLogContext(context)}</p>
              {saveError && <p role="alert" className="text-sm text-warning">{saveError}</p>}
              <Button type="submit" disabled={savingManual} className="w-full rounded-xl">
                {savingManual ? 'Sparar…' : 'Spara och lägg till'}
              </Button>
            </form>
          </div>
        )}

        {/* Found food */}
        {foundFood && !searching && (
          <FoodAddSheet
            food={foundFood}
            context={context}
            onClose={() => {
              setFoundFood(null);
              setNotFound(false);
              setBarcode('');
              router.back();
            }}
            onAdded={(destination) => {
              setFoundFood(null);
              toast.success('Tillagt i dagboken');
              router.push(withLogContext('/app', destination));
            }}
          />
        )}
      </div>
    </div>
  );
}
