import { Check } from 'lucide-react';
import { useLifestyle } from '@/hooks/use-lifestyle';
import { ROUTINE_CHECKINS, routineStatuses, type ManualRoutine } from '@/lib/routines';

export function RoutineList({ life, foodLogged, editable = false, onCompleted }: {
  life: ReturnType<typeof useLifestyle>;
  foodLogged: boolean;
  editable?: boolean;
  onCompleted?: (key: string) => void;
}) {
  if (life.failed) return <p className="text-sm text-muted-foreground">Rutinerna kunde inte hämtas.</p>;
  if (life.loading) return null;
  const routines = routineStatuses(life.preferences, life.habits, life.checkin, foodLogged, life.habitsDone);
  if (!routines.length) return <p className="text-sm text-muted-foreground">Välj upp till fem rutiner som passar din vardag.</p>;

  return (
    <ul className="divide-y divide-border">
      {routines.map(({ key, label, done }) => {
        const habit = key.startsWith('habit:');
        const field = ROUTINE_CHECKINS[key as ManualRoutine];
        return (
          <li key={key} className="flex min-h-11 items-center gap-3 text-sm">
            {editable && (habit || field) ? (
              <label className="flex w-full min-h-11 items-center gap-3">
                <input type="checkbox" className="size-5 accent-primary" checked={done} disabled={life.saving}
                  onChange={async () => {
                    const saved = await (habit ? life.toggleHabit(key.slice(6)) : life.updateCheckin({ [field!]: !done }));
                    if (saved && !done) onCompleted?.(key);
                  }} />
                {label}
              </label>
            ) : (
              <>
                <span className="grid size-5 shrink-0 place-items-center" aria-hidden>
                  {done ? <Check className="size-4 text-brand" /> : <span className="size-3 rounded-full border border-current text-muted-foreground" />}
                </span>
                {label}
                <span className="sr-only">{done ? 'Klar' : 'Inte klar'}</span>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
