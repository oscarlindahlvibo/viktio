import { useState } from 'react';
import { searchLocalFoods, saveIngredientCorrection } from '@/lib/api';
import type { LocalFoodSearchResult } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
    <Button variant="ghost" aria-expanded={open} className="min-h-11" onClick={() => setOpen(!open)}>Rätta</Button>
    {open && <div className="space-y-4 rounded-[20px] bg-surface p-4 text-foreground">
      <p className="text-sm text-muted-foreground">Rättningen gäller bara dig och vikten i hela originalreceptet.</p>
      <label className="block text-sm font-medium">Sök vara
        <Input className="mt-2 rounded-xl" value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      <Button variant="outline" disabled={busy || query.trim().length < 2} onClick={search}>Sök</Button>
      {results.length > 0 && <div className="max-h-48 divide-y divide-border overflow-y-auto">{results.map(f => (
        <label key={f.id} className="flex min-h-11 items-center gap-3 py-2 text-sm">
          <input type="radio" className="size-4 shrink-0 accent-primary" name={`food-${ingredientId}`} checked={selected === f.id} onChange={() => setSelected(f.id)} />
          {f.name}
        </label>
      ))}</div>}
      <label className="block text-sm font-medium">Vikt i gram
        <Input inputMode="decimal" className="mt-2 rounded-xl" value={weight} onChange={e => setWeight(e.target.value)} />
      </label>
      <Button disabled={busy || !selected} onClick={save}>{busy ? 'Sparar…' : 'Spara min rättning'}</Button>
    </div>}
  </div>;
}
