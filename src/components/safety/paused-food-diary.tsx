import { useState } from 'react';
import { PausedFoodEntry } from './paused-food-entry';
import { Plus, Trash2 } from 'lucide-react';
import { MEAL_LABELS } from '@/hooks/use-daily-data';
import { toLocalDate } from '@/lib/dates';
import type { FoodLogEntry, PointEngineConfig } from '@/lib/types';

export function PausedFoodDiary({ meals, date, config, engineVersionId, onDelete, onAdded }: {
  meals: Record<string, FoodLogEntry[]>;
  date: string;
  config: PointEngineConfig | null;
  engineVersionId: string | null;
  onDelete: (id: string) => void;
  onAdded: () => void;
}) {
  const [addingMeal, setAddingMeal] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      {Object.entries(meals).map(([type, entries]) => (
        <section key={type} className="rounded-3xl bg-card text-card-foreground shadow-card p-4">
          <h3 className="font-semibold">{MEAL_LABELS[type]}</h3>
          {entries.length === 0 && <p className="mt-2 text-sm text-muted-foreground">Inget loggat</p>}
          <ul className="divide-y divide-border">
            {entries.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-3 text-sm">
                <span>{entry.name} <span className="text-muted-foreground">{entry.weight_g ? `${entry.weight_g} g` : ''}</span></span>
                <button type="button" className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:text-destructive" onClick={() => onDelete(entry.id)} aria-label={`Ta bort ${entry.name}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
          {date === toLocalDate() && (
            <button type="button" onClick={() => setAddingMeal(type)} className="mt-2 flex min-h-11 items-center gap-2 text-sm font-medium text-foreground">
              <Plus className="h-4 w-4" /> Lägg till
            </button>
          )}
        </section>
      ))}
      {addingMeal && (
        <PausedFoodEntry
          meal={addingMeal}
          label={MEAL_LABELS[addingMeal]}
          date={date}
          config={config}
          engineVersionId={engineVersionId}
          onClose={() => setAddingMeal(null)}
          onAdded={() => { setAddingMeal(null); onAdded(); }}
        />
      )}
    </div>
  );
}
