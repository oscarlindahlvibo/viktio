import { useState } from 'react';
import { searchLocalFoods, saveIngredientCorrection } from '@/lib/api';
import type { LocalFoodSearchResult } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export function IngredientCorrection({ ingredientId, foodId, weightG, onSaved }: {
  ingredientId: string; foodId: string | null; weightG: number | null; onSaved: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocalFoodSearchResult[]>([]);
  const [selected, setSelected] = useState(foodId);
  const [weight, setWeight] = useState(String(weightG ?? ''));
  const [busy, setBusy] = useState(false);
  async function search() {
    setBusy(true);
    try { setResults(await searchLocalFoods(query)); }
    catch { toast.error('Kunde inte söka efter varor'); }
    finally { setBusy(false); }
  }
  async function save() {
    if (!selected) return;
    setBusy(true);
    try {
      await saveIngredientCorrection(ingredientId, selected, Number(weight.replace(',', '.')));
      await onSaved();
      setOpen(false);
      toast.success('Din rättning har sparats');
    } catch { toast.error('Kunde inte spara rättningen. Kontrollera vara och vikt.'); }
    finally { setBusy(false); }
  }
  return <div className="w-full">
    <Button variant="ghost" onClick={() => setOpen(!open)}>Rätta</Button>
    {open && <div className="space-y-2 border-t pt-2">
      <p className="text-xs text-muted-foreground">Rättningen gäller bara dig och vikten i hela originalreceptet.</p>
      <label className="block text-sm">Sök vara<input className="block w-full rounded border p-2" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <Button variant="outline" disabled={busy || query.trim().length < 2} onClick={search}>Sök</Button>
      <div className="max-h-48 overflow-y-auto">{results.map(f => <label key={f.id} className="block p-2 text-sm">
        <input type="radio" name={`food-${ingredientId}`} checked={selected === f.id} onChange={() => setSelected(f.id)} /> {f.name}
      </label>)}</div>
      <label className="block text-sm">Vikt i gram<input inputMode="decimal" className="block w-full rounded border p-2" value={weight} onChange={e => setWeight(e.target.value)} /></label>
      <Button disabled={busy || !selected} onClick={save}>{busy ? 'Sparar…' : 'Spara min rättning'}</Button>
    </div>}
  </div>;
}
