import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/components/providers/auth-provider';
import { pausedFoodLogNutrition } from './paused-food-log';
import { positiveNumber } from '@/lib/safety';
import { supabase } from '@/lib/supabase/client';
import type { FoodNutrition, PointEngineConfig } from '@/lib/types';

interface CatalogFood {
  id: string;
  name: string;
  brand: string | null;
  zero_point: boolean;
  manual_points: number | null;
  food_nutrition: FoodNutrition[];
}

export function PausedFoodEntry({ meal, label, date, config, engineVersionId, onClose, onAdded }: {
  meal: string;
  label: string;
  date: string;
  config: PointEngineConfig | null;
  engineVersionId: string | null;
  onClose: () => void;
  onAdded: () => void;
}) {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CatalogFood[] | null>(null);
  const [selected, setSelected] = useState<CatalogFood | null>(null);
  const [grams, setGrams] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!query.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const term = query.trim().replace(/[\\%_]/g, '\\$&');
      const { data, error: searchError } = await supabase.from('foods')
        .select('id,name,brand,zero_point,manual_points,food_nutrition!inner(*)')
        .ilike('name', `%${term}%`)
        .eq('food_nutrition.unit', 'g')
        .gt('food_nutrition.per_amount', 0)
        .order('name')
        .limit(20);
      if (searchError) throw searchError;
      setResults(data as CatalogFood[]);
    } catch {
      setError('Sökningen misslyckades. Försök igen.');
    } finally {
      setBusy(false);
    }
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    const weight = Number(grams);
    const nutrition = selected?.food_nutrition[0];
    if (!user || !selected || !nutrition || !positiveNumber(weight) || busy) return;
    const logged = pausedFoodLogNutrition(nutrition, weight, selected.zero_point, selected.manual_points, config ?? undefined);
    if (!logged) {
      setError('Energin för den här varan är okänd, så den kan inte sparas.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { error: saveError } = await supabase.from('food_log').insert({
        user_id: user.id,
        food_id: selected.id,
        name: selected.name,
        meal_type: meal,
        logged_at: date,
        quantity: weight,
        unit: 'g',
        weight_g: weight,
        ...logged,
        engine_version_id: engineVersionId,
      });
      if (saveError) throw saveError;
      onAdded();
    } catch {
      setError('Maten kunde inte sparas. Försök igen.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent className="max-h-[85dvh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-3xl border-0 shadow-card sm:rounded-3xl">
        <DialogTitle>Lägg till mat</DialogTitle>
        <DialogDescription>{label}</DialogDescription>
        {selected ? (
          <form onSubmit={add} className="space-y-3">
            <p className="font-medium">{selected.name}</p>
            <Label htmlFor="paused-diary-grams">Mängd i gram</Label>
            <Input id="paused-diary-grams" type="number" min="0" step="any" inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} />
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => { setSelected(null); setError(''); }} disabled={busy}>Tillbaka</Button>
              <Button type="submit" disabled={busy || !positiveNumber(Number(grams))}>Spara i dagboken</Button>
            </div>
          </form>
        ) : (
          <>
            <form onSubmit={search} className="flex items-end gap-2">
              <div className="flex-1 space-y-2">
                <Label htmlFor="paused-diary-search">Livsmedel</Label>
                <Input id="paused-diary-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              <Button type="submit" disabled={busy || !query.trim()}>Sök</Button>
            </form>
            {results && (results.length ? (
              <ul>
                {results.map((food) => (
                  <li key={food.id}>
                    <button className="min-h-11 w-full border-t border-border px-2 py-3 text-left hover:bg-muted" type="button" onClick={() => { setSelected(food); setGrams(''); setError(''); }} disabled={busy}>
                      {food.name} {food.brand && <span className="text-sm text-muted-foreground">{food.brand}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">Inga livsmedel hittades</p>)}
          </>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
