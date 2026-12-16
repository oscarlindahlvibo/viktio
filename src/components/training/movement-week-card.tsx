import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/providers/auth-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { movementWeek, summarizeMovement } from '@/lib/activity';
import { toLocalDate } from '@/lib/dates';
import { supabase } from '@/lib/supabase/client';

export function MovementWeekCard({ date = toLocalDate(), editable = false, revision = 0 }: {
  date?: string; editable?: boolean; revision?: number;
}) {
  const { user, profile, refreshProfile } = useAuth();
  const userId = user?.id;
  const { start, end } = movementWeek(date);
  const scope = `${userId}:${start}`;
  const goal = profile?.id === userId
    ? (profile as { weekly_movement_minutes?: number } | null)?.weekly_movement_minutes
    : null;
  const [total, setTotal] = useState<{ scope: string; minutes: number; kcal: number }>();
  const [errorScope, setErrorScope] = useState<string>();
  const [minutes, setMinutes] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void supabase.from('activity_log').select('duration_min, estimated_kcal, source')
      .eq('user_id', userId).gte('logged_at', start).lte('logged_at', end)
      .then(({ data, error }) => {
        if (!active) return;
        setErrorScope(error ? scope : undefined);
        if (!error) setTotal({ scope, ...summarizeMovement(data ?? []) });
      });
    return () => { active = false; };
  }, [start, end, scope, userId, revision]);

  const save = async (goalMinutes: number | null) => {
    if (!userId || saving) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('profiles').update({ weekly_movement_minutes: goalMinutes }).eq('id', userId).select('id').single();
      if (error) throw error;
      await refreshProfile();
      setMinutes(null);
    } catch {
      toast.error('Kunde inte spara rörelsemålet.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mb-6 space-y-4 rounded-3xl bg-card p-6 text-card-foreground shadow-card">
      <h2 className="text-lg font-semibold tracking-tight">{start === movementWeek(toLocalDate()).start ? 'Veckans rörelse' : 'Rörelse den här veckan'}</h2>
      {errorScope === scope ? <p className="text-sm text-muted-foreground">Veckans rörelse kunde inte hämtas.</p> :
        total?.scope === scope && (
          <div className="space-y-2">
            <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
              <span className="text-4xl font-light tracking-tight">{total.minutes}</span>
              <span className="text-sm text-muted-foreground">{goal ? `av ${goal} min` : 'min'}</span>
            </p>
            {goal != null && goal > 0 && (
              <div role="progressbar" aria-label="Rörelse mot veckomålet" aria-valuemin={0} aria-valuemax={goal}
                aria-valuenow={Math.min(total.minutes, goal)} aria-valuetext={`${total.minutes} av ${goal} minuter`}
                className="h-1 overflow-hidden rounded-full bg-muted text-brand">
                <div className="h-full rounded-full bg-current" style={{ width: `${Math.min(total.minutes / goal, 1) * 100}%` }} />
              </div>
            )}
            {total.kcal > 0 && <p className="text-sm text-muted-foreground">Cirka {Math.round(total.kcal)} kcal</p>}
          </div>
        )}
      {editable && (minutes === null ?
        <Button variant="outline" className="min-h-11" onClick={() => setMinutes(goal ? String(goal) : '')}>
          {goal ? 'Ändra veckomål' : 'Välj ett veckomål'}
        </Button> :
        <form className="space-y-2" onSubmit={(event) => {
          event.preventDefault();
          const value = Number(minutes);
          if (Number.isInteger(value) && value >= 1 && value <= 10080) void save(value);
        }}>
          <label className="block text-sm">Mitt veckomål i minuter
            <Input required type="number" min={1} max={10080} className="mt-2 rounded-xl" value={minutes} onChange={(event) => setMinutes(event.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-11" disabled={saving}>Spara mål</Button>
            {goal && <Button type="button" className="min-h-11" variant="outline" disabled={saving} onClick={() => save(null)}>Ta bort mål</Button>}
            <Button type="button" className="min-h-11" variant="ghost" disabled={saving} onClick={() => setMinutes(null)}>Stäng</Button>
          </div>
        </form>
      )}
    </section>
  );
}
