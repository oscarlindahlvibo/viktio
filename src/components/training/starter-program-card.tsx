import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Link } from '@/lib/navigation';
import { toLocalDate } from '@/lib/dates';
import { supabase } from '@/lib/supabase/client';
import {
  changeStarterWeek, deferStarterSession, localDatePlus, starterWeek, STARTER_KEY, type StarterEnrollment,
} from '@/lib/starter-program';

export function StarterProgramCard({ plan, userId, reload }: {
  plan: StarterEnrollment; userId: string; reload: () => Promise<void>;
}) {
  const today = toLocalDate();
  const state = starterWeek(plan, today);
  const [moving, setMoving] = useState(false);
  const [date, setDate] = useState(localDatePlus(today, 1));
  const [saving, setSaving] = useState(false);

  if (!state) return null;
  const { week, slot, day, requiredDone, expired, canStart, canAdvance, deferredUntil, walkMinutes, required, optional } = state;
  const walks = required.filter((kind) => kind === 'walk').length;
  const extraWalk = optional.includes('walk');
  const label = day === 'walk' ? 'Promenad eller sittande rörelse' : 'Enkel styrka';

  const update = async (patch: Partial<StarterEnrollment> | null) => {
    if (!patch || saving) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('training_programs').update(patch)
        .eq('user_id', userId).eq('program_key', STARTER_KEY).eq('next_day', plan.next_day)
        .eq('started_at', plan.started_at).select('user_id').single();
      await reload();
      if (error) throw error;
      setMoving(false);
    } catch {
      toast.error('Kunde inte ändra planen. Försök igen.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl bg-card border border-border p-4 mb-4 space-y-3">
      <div>
        <h2 className="text-lg font-bold">Kom igång · vecka {week + 1} av 4</h2>
        <p className="text-sm text-muted-foreground">
          {extraWalk ? `${walks}–${walks + 1}` : walks} rörelsetillfällen à {walkMinutes[0] === walkMinutes[1] ? walkMinutes[0] : walkMinutes.join('–')} min
          {' · '}{optional.includes('strength') ? '1–2 styrketillfällen på olika dagar' : '1 styrketillfälle'}
        </p>
      </div>
      {(slot > 0 || !expired) && <p className="text-sm">{Math.min(slot, required.length)} av {required.length} planerade tillfällen</p>}
      {expired && <p className="text-sm text-muted-foreground">Välj gärna den korta varianten första gången tillbaka.</p>}
      {requiredDone && week === 3 && (
        <p className="text-sm">Du har kommit till slutet av din startperiod. Vill du fortsätta på samma nivå, göra den kortare eller ändra något?</p>
      )}
      {day && (
        <div className="space-y-2">
          <p className="text-sm font-medium">{requiredDone ? 'Frivilligt tillfälle' : 'Nästa tillfälle'} · {label}</p>
          {!canStart && deferredUntil && (
            <p className="text-sm text-muted-foreground">Planerat till {new Date(`${deferredUntil}T12:00:00`).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long' })}.</p>
          )}
          <div className="flex flex-wrap gap-2">
            {canStart && !saving && (
              <Link className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground"
                href={`/app/traning/pass?program=${STARTER_KEY}&day=${plan.next_day}`}>
                Starta tillfället
              </Link>
            )}
            {!canStart && <Button variant="outline" className="min-h-11" disabled={saving}
              onClick={() => update({ starter_deferred_until: null, starter_deferred_day: null })}>Gör tillfället i dag</Button>}
            <Button variant="outline" className="min-h-11" disabled={saving} onClick={() => setMoving(!moving)}>Flytta tillfället</Button>
          </div>
          {moving && <form className="space-y-2" onSubmit={(event) => {
            event.preventDefault();
            void update(deferStarterSession(plan, today, date));
          }}>
            <label className="block text-sm">Planer kan behöva flyttas. Vilken dag skulle passa bättre?
              <Input type="date" required min={localDatePlus(today, 1)} value={date} onChange={(event) => setDate(event.target.value)} />
            </label>
            <Button className="min-h-11" disabled={saving}>Spara datum</Button>
          </form>}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="min-h-11" disabled={saving}
          onClick={() => update(changeStarterWeek(plan, today, false, new Date().toISOString()))}>Upprepa veckan</Button>
        {canAdvance && <Button variant="outline" className="min-h-11" disabled={saving}
          onClick={() => update(changeStarterWeek(plan, today, true, new Date().toISOString()))}>Veckan kändes hanterbar, gå vidare</Button>}
      </div>
    </section>
  );
}
