import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLifestyle } from '@/hooks/use-lifestyle';
import { MAX_ROUTINES, routineOptions, validRoutineSelection } from '@/lib/routines';

export function RoutineSettings({ life, onClose }: { life: ReturnType<typeof useLifestyle>; onClose: () => void }) {
  const options = routineOptions(life.habits);
  const [draft, setDraft] = useState(() => ({
    ...life.preferences,
    routine_keys: life.preferences.routine_keys.filter((key) => options.some((option) => option.key === key)),
  }));
  const keys = draft.routine_keys;
  const valid = validRoutineSelection(keys, options)
    && draft.routine_water_glasses >= 1 && draft.routine_water_glasses <= 14
    && Number.isInteger(draft.routine_water_glasses)
    && draft.routine_sleep_start !== '' && draft.routine_sleep_end !== '';

  return (
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault();
      if (valid && await life.savePreferences(draft)) onClose();
    }}>
      <fieldset disabled={life.saving}>
        <legend className="mb-2 text-sm text-muted-foreground">Välj 1–5 dagliga rutiner.</legend>
        <div className="divide-y divide-border">
          {options.map(({ key, label }) => (
            <label key={key} className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={keys.includes(key)}
                disabled={!keys.includes(key) && keys.length >= MAX_ROUTINES}
                onChange={() => setDraft({ ...draft, routine_keys: keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key] })} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {keys.includes('water') && (
        <label className="block space-y-2 text-sm">Mitt vattenmål (glas à 2,5 dl)
          <Input type="number" min={1} max={14} required value={draft.routine_water_glasses || ''}
            onChange={(event) => setDraft({ ...draft, routine_water_glasses: Number(event.target.value) })} />
          <span className="text-muted-foreground">Var skulle ett glas eller en flaska vara lätt att komma ihåg?</span>
        </label>
      )}
      {keys.includes('sleep') && (
        <div className="grid grid-cols-2 gap-3 text-sm">
          <label>Tidigaste läggdags
            <Input type="time" required value={draft.routine_sleep_start.slice(0, 5)}
              onChange={(event) => setDraft({ ...draft, routine_sleep_start: event.target.value })} />
          </label>
          <label>Senaste läggdags
            <Input type="time" required value={draft.routine_sleep_end.slice(0, 5)}
              onChange={(event) => setDraft({ ...draft, routine_sleep_end: event.target.value })} />
          </label>
        </div>
      )}
      <div className="flex gap-2">
        <Button type="submit" className="min-h-11" disabled={!valid || life.saving}>Spara rutiner</Button>
        <Button type="button" className="min-h-11" variant="outline" onClick={onClose}>Stäng</Button>
      </div>
    </form>
  );
}
