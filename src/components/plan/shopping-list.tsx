import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { shoppingCheckKey, type PlanItem, type ShoppingItem } from '@/lib/meal-plan';
import { readShoppingChecks, readShoppingItems, setShoppingCheck } from './plan-data';

type ShoppingData = { items: ShoppingItem[]; incomplete: boolean; checked: Set<string> };

export function PlanShoppingList({ planId, items }: { planId: string | null; items: PlanItem[] }) {
  const [data, setData] = useState<ShoppingData>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState<string>();

  useEffect(() => {
    setData(undefined);
    setError(false);
    let active = true;
    void Promise.all([readShoppingItems(items), planId ? readShoppingChecks(planId) : new Set<string>()])
      .then(([ingredients, checked]) => {
        if (active) setData({ ...ingredients, checked });
      }).catch(() => {
        if (active) setError(true);
      });
    return () => { active = false; };
  }, [items, planId, retry]);

  async function toggle(item: ShoppingItem, checked: boolean) {
    if (!planId || pending) return;
    const key = shoppingCheckKey(item);
    setPending(key);
    try {
      await setShoppingCheck(planId, item, checked);
      setData((value) => {
        if (!value) return value;
        const updated = new Set(value.checked);
        if (checked) updated.add(key);
        else updated.delete(key);
        return { ...value, checked: updated };
      });
    } catch {
      toast.error('Kunde inte spara avbockningen');
    } finally {
      setPending(undefined);
    }
  }

  const groups = new Map<string, ShoppingItem[]>();
  for (const item of data?.items ?? []) {
    const group = groups.get(item.category);
    if (group) group.push(item);
    else groups.set(item.category, [item]);
  }

  return (
    <section aria-labelledby="shopping-heading" className="space-y-3 rounded-3xl bg-card shadow-card p-4">
      <h2 id="shopping-heading" className="font-semibold">Inköpslista</h2>
      {error ? (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-warning">Kunde inte läsa inköpslistan.</p>
          <Button type="button" variant="outline" onClick={() => setRetry((value) => value + 1)}>Försök igen</Button>
        </div>
      ) : !data ? <p role="status" className="text-sm text-muted-foreground">Laddar ingredienser …</p> : (
        <>
          {data.incomplete && <p role="status" className="text-sm text-warning">Ingredienslistan saknas för minst ett recept.</p>}
          {groups.size === 0 && !data.incomplete && (
            <p className="text-sm text-muted-foreground">Ingredienser visas här när du planerar ett recept.</p>
          )}
          {[...groups].map(([category, rows]) => (
            <div key={category}>
              <h3 className="mb-1 text-sm font-medium">{category}</h3>
              <ul className="divide-y">
                {rows.map((item) => {
                  const checked = data.checked.has(shoppingCheckKey(item));
                  return (
                    <li key={item.key}>
                      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                        <input type="checkbox" className="h-4 w-4 accent-primary" checked={checked}
                          disabled={pending !== undefined} onChange={(event) => void toggle(item, event.currentTarget.checked)} />
                        <span className={checked ? 'text-muted-foreground line-through' : undefined}>{item.name}</span>
                        <span className="ml-auto shrink-0 text-muted-foreground">
                          {item.grams == null ? 'Vikt saknas' : `${item.grams.toLocaleString('sv-SE', { maximumFractionDigits: 1 })} g`}
                          {item.incomplete && item.grams != null ? ' + okänd vikt' : ''}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
