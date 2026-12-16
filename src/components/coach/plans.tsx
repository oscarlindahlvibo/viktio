import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/supabase/client';
import { ifThenReminderText, MAX_COACH_PLANS, PLAN_FIELD_LIMIT, PLAN_SUGGESTIONS, type CoachPlan } from '@/lib/coach/plans';

const COLUMNS = 'id,situation,action,active,reminder_selected';

export function CoachPlans({ userId }: { userId: string }) {
  const [plans, setPlans] = useState<CoachPlan[]>();
  const [situation, setSituation] = useState('');
  const [action, setAction] = useState('');
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const write = useRef(false);
  const draftId = useRef<string>();

  useEffect(() => {
    let active = true;
    supabase.from('coach_plans').select(COLUMNS).eq('user_id', userId).order('created_at').then(({ data, error }) => {
      if (!active) return;
      if (error) setError('Planerna kunde inte hämtas.');
      else setPlans(data ?? []);
    });
    return () => { active = false; };
  }, [userId, revision]);

  async function change(operation: () => PromiseLike<{ error: unknown }>, apply: () => void) {
    if (write.current) return;
    write.current = true;
    setSaving(true);
    setError('');
    try {
      const result = await operation();
      if (result.error) {
        if ((result.error as { code?: string }).code === '23514') setRevision((value) => value + 1);
        throw result.error;
      }
      apply();
    } catch {
      setError('Ändringen kunde inte sparas. Försök igen.');
    } finally {
      write.current = false;
      setSaving(false);
    }
  }

  function add(event: FormEvent) {
    event.preventDefault();
    if (!plans || plans.length >= MAX_COACH_PLANS || !situation.trim() || !action.trim()) return;
    let saved: CoachPlan;
    void change(async () => {
      draftId.current ??= crypto.randomUUID();
      const result = await supabase.from('coach_plans').upsert({
        id: draftId.current, user_id: userId, situation: situation.trim(), action: action.trim(),
      }, { onConflict: 'id' }).select(COLUMNS).single();
      if (result.data) saved = result.data;
      return result;
    }, () => {
      draftId.current = undefined;
      setPlans((current) => [...(current ?? []).filter(({ id }) => id !== saved.id), saved]);
      setSituation('');
      setAction('');
    });
  }

  function update(plan: CoachPlan, patch: Partial<Pick<CoachPlan, 'active' | 'reminder_selected'>>) {
    void change(() => supabase.from('coach_plans').update(patch).eq('user_id', userId).eq('id', plan.id).select('id').single(),
      () => setPlans((current) => current?.map((row) => row.id === plan.id ? { ...row, ...patch } : row)));
  }

  return (
    <Card className="space-y-4 rounded-3xl border-0 p-6 shadow-card">
      <div className="space-y-2">
        <h2 className="text-lg font-semibold tracking-tight">Mina om–så-planer</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">Välj vad du vill prova när en situation dyker upp. Du kan spara upp till fem planer.</p>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!plans && (error ? (
        <Button type="button" variant="outline" onClick={() => { setError(''); setRevision((value) => value + 1); }}>Försök igen</Button>
      ) : <p role="status" className="text-sm">Hämtar planer</p>)}
      {!!plans?.length && <ul className="divide-y divide-border">
        {plans.map((plan) => (
          <li key={plan.id} className="space-y-2 break-words py-4">
            <p>{ifThenReminderText(plan)}</p>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" className="size-5 accent-primary" checked={plan.reminder_selected}
                disabled={!plan.active || saving} onChange={(event) => update(plan, { reminder_selected: event.target.checked })} />
              Välj som påminnelse
            </label>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" type="button" disabled={saving} onClick={() =>
                update(plan, { active: !plan.active, ...(plan.active ? { reminder_selected: false } : {}) })}>
                {plan.active ? 'Pausa plan' : 'Aktivera plan'}
              </Button>
              <Button variant="ghost" type="button" disabled={saving} onClick={() => void change(
                () => supabase.from('coach_plans').delete().eq('user_id', userId).eq('id', plan.id).select('id').single(),
                () => setPlans((current) => current?.filter(({ id }) => id !== plan.id)),
              )}>Ta bort</Button>
            </div>
          </li>
        ))}
      </ul>}
      {!!plans?.some(({ active }) => active) && <p className="text-sm text-muted-foreground">Påminnelsevalet sparas i planen. Leverans av notiser kräver stöd i påminnelseinställningarna.</p>}
      {plans && plans.length < MAX_COACH_PLANS && (
        <form className="space-y-4" onSubmit={add}>
          <label className="block text-sm">Använd ett planförslag
            <select className="mt-2 block min-h-11 w-full rounded-xl border border-current bg-background px-3 text-muted-foreground" value="" disabled={saving}
              onChange={(event) => {
                if (!event.target.value) return;
                const proposal = PLAN_SUGGESTIONS[Number(event.target.value)];
                if (proposal) { setSituation(proposal.situation); setAction(proposal.action); }
              }}>
              <option value="">Välj ett förslag</option>
              {PLAN_SUGGESTIONS.map((plan, index) => <option value={index} key={plan.situation}>{ifThenReminderText(plan)}</option>)}
            </select>
          </label>
          <label className="block text-sm">Om
            <Input required maxLength={PLAN_FIELD_LIMIT} value={situation} disabled={saving}
              onChange={(event) => setSituation(event.target.value)} />
          </label>
          <label className="block text-sm">Så
            <Input required maxLength={PLAN_FIELD_LIMIT} value={action} disabled={saving}
              onChange={(event) => setAction(event.target.value)} />
          </label>
          <Button type="submit" className="min-h-11" disabled={saving || !situation.trim() || !action.trim()}>Spara plan</Button>
        </form>
      )}
    </Card>
  );
}
