import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { QuickFoodLists, recentAmountLabel } from '@/components/food/quick-food-lists';
import { useFoodFavorites } from '@/components/food/favorites';
import { formatLogContext, type LogContext } from '@/lib/log-context';
import { searchPlanTargets, type PlanTarget } from './plan-data';

export function PlanPicker({ context, userId, onSave, onClose }: {
  context: LogContext;
  userId: string;
  onSave: (target: PlanTarget, quantity: number) => Promise<void>;
  onClose: () => void;
}) {
  const favorites = useFoodFavorites();
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<{ term: string; rows: PlanTarget[]; failed?: boolean }>();
  const [target, setTarget] = useState<PlanTarget>();
  const [quantity, setQuantity] = useState('1');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const term = query.trim();

  useEffect(() => {
    if (term.length < 2) return;
    let active = true;
    const timer = setTimeout(() => {
      void searchPlanTargets(term, userId).then((rows) => {
        if (active) setResult({ term, rows });
      }).catch(() => {
        if (active) setResult({ term, rows: [], failed: true });
      });
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [term, userId]);

  function select(selection: PlanTarget) {
    setTarget(selection);
    setQuantity('1');
    setError('');
  }

  return (
    <Sheet open onOpenChange={(open) => { if (!open && !pending.current) onClose(); }}>
      <SheetContent side="bottom" className="mx-auto max-h-[90dvh] max-w-md overflow-y-auto rounded-t-3xl pb-[max(1.5rem,env(safe-area-inset-bottom))] pr-12">
        <SheetTitle>Lägg till i veckoplanen</SheetTitle>
        <SheetDescription className="mt-1 mb-4">{formatLogContext(context)}</SheetDescription>
        {target ? (
          <form className="space-y-4" onSubmit={(event) => {
            event.preventDefault();
            const amount = Number(quantity.replace(',', '.'));
            if (pending.current || !Number.isFinite(amount) || amount <= 0) return;
            pending.current = true;
            setSaving(true);
            setError('');
            void onSave(target, amount).then(onClose).catch((failure: unknown) => {
              setError(failure instanceof Error ? failure.message : 'Kunde inte spara planraden. Försök igen.');
            }).finally(() => {
              pending.current = false;
              setSaving(false);
            });
          }}>
            <p className="font-semibold">{target.name}</p>
            <label className="block space-y-1 text-sm">
              <span>{target.recent
                ? `Antal gånger senaste mängden (${recentAmountLabel(target.recent)})`
                : target.column === 'saved_meal_id' ? 'Antal måltider' : 'Antal portioner'}</span>
              <Input autoFocus value={quantity} onChange={(event) => setQuantity(event.target.value)} inputMode="decimal" disabled={saving} />
            </label>
            {error && <p role="alert" className="text-sm text-warning">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={saving || !(Number(quantity.replace(',', '.')) > 0)}>Spara i planen</Button>
              <Button type="button" variant="outline" disabled={saving} onClick={() => setTarget(undefined)}>Välj annan</Button>
            </div>
          </form>
        ) : (
          <>
            <label className="relative block">
              <Search className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" aria-hidden="true" />
              <Input value={query} onChange={(event) => {
                if (term !== event.target.value.trim()) setResult(undefined);
                setQuery(event.target.value);
              }} placeholder="Sök varor, recept och sparade måltider" aria-label="Sök varor, recept och sparade måltider"
                className="h-11 pl-10" />
            </label>
            {term.length >= 2 ? (
              <div className="mt-4">
                {result?.term !== term ? <p role="status" className="text-sm text-muted-foreground">Söker …</p>
                  : result.failed ? <p role="alert" className="text-sm text-warning">Sökningen kunde inte slutföras.</p>
                  : result.rows.length === 0 ? <p role="status" className="text-sm text-muted-foreground">Inga träffar</p>
                  : <ul className="divide-y rounded-xl border bg-card px-2">
                    {result.rows.map((row) => (
                      <li key={`${row.column}:${row.id}`}>
                        <button type="button" onClick={() => select(row)}
                          className="block min-h-11 w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-muted">
                          <span className="block font-medium">{row.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {row.column === 'recipe_id' ? 'Recept' : row.column === 'saved_meal_id' ? 'Sparad måltid' : 'Vara'}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>}
              </div>
            ) : (
              <div className="mt-4">
                <QuickFoodLists context={context} favorites={favorites} onSelect={(row) => select({
                  ...row.target, name: row.name, recent: row.recent,
                })} />
              </div>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
