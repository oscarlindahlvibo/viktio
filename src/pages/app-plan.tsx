import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/components/providers/auth-provider';
import { usePointsPause } from '@/components/safety/use-points-pause';
import { Button } from '@/components/ui/button';
import { PlanPicker } from '@/components/plan/plan-picker';
import { PlanShoppingList } from '@/components/plan/shopping-list';
import {
  copyPreviousWeek, getPlanId, logPlanItem, preparePlanRows, readPlan, savePlanItem, type PlanTarget,
} from '@/components/plan/plan-data';
import { showFoodLogUndo } from '@/components/food/undo';
import { usePointEngineConfig } from '@/hooks/use-daily-data';
import { shiftLocalDate, toLocalDate } from '@/lib/dates';
import { createLogWriteId, formatLogDate, MEALS, readLogDate, type LogContext } from '@/lib/log-context';
import { dayPoints, mondayOf, weekDates, type PlanItem } from '@/lib/meal-plan';
import { formatPoints } from '@/lib/points';
import { supabase } from '@/lib/supabase/client';
import type { MealType } from '@/lib/types';

const meals = Object.entries(MEALS) as [MealType, string][];

export default function PlanPage() {
  const { user } = useAuth();
  const userId = user?.id;
  const { pointsPaused } = usePointsPause();
  const { config, engineVersionId } = usePointEngineConfig();
  const [params, setParams] = useSearchParams();
  const today = toLocalDate();
  const week = mondayOf(readLogDate(params) ?? today);
  const [snapshot, setSnapshot] = useState<{ userId: string; week: string; plan?: Awaited<ReturnType<typeof readPlan>> }>();
  const [budget, setBudget] = useState<{ userId: string; points: number | null }>();
  const [version, setVersion] = useState(0);
  const [slot, setSlot] = useState<{ context: LogContext; day: number }>();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const writeId = useRef<string>();
  const addButton = useRef<HTMLButtonElement>();

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void readPlan(userId, week).then((plan) => {
      if (active) setSnapshot({ userId, week, plan });
    }).catch(() => {
      if (active) setSnapshot({ userId, week });
    });
    return () => { active = false; };
  }, [userId, week, version]);

  useEffect(() => {
    if (!userId || pointsPaused) return;
    let active = true;
    void supabase.from('user_goals').select('daily_points_budget').eq('user_id', userId).maybeSingle()
      .then(({ data, error }) => {
        if (active) setBudget({ userId, points: error ? null : data?.daily_points_budget ?? null });
      });
    return () => { active = false; };
  }, [userId, pointsPaused]);

  const current = snapshot?.userId === userId && snapshot?.week === week ? snapshot : undefined;
  const plan = current?.plan;
  const totals = dayPoints(plan?.items ?? []);
  const dates = weekDates(week);
  const dailyBudget = budget?.userId === userId ? budget?.points : null;

  function changeWeek(offset: number) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('date', shiftLocalDate(week, offset));
      return next;
    });
  }

  function refresh() {
    setVersion((value) => value + 1);
  }

  async function mutate(operation: () => Promise<void>, errorMessage: string) {
    if (pending.current || busy) return;
    pending.current = true;
    setBusy(true);
    try {
      await operation();
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : errorMessage);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function add(target: PlanTarget, quantity: number) {
    if (!userId || !slot || !writeId.current) return;
    const rows = await preparePlanRows(target, quantity, config ?? undefined, engineVersionId);
    const planId = plan?.id ?? await getPlanId(userId, week);
    await savePlanItem(planId, writeId.current, {
      day_of_week: slot.day, meal_type: slot.context.meal,
      food_id: null, recipe_id: null, saved_meal_id: null, [target.column]: target.id,
      name: rows.length === 1 && target.column !== 'saved_meal_id' ? rows[0].name : target.name,
      points: rows.reduce((sum, row) => sum + row.points, 0), diary_rows: rows,
    });
    refresh();
  }

  function log(item: PlanItem) {
    if (!userId) return;
    void mutate(async () => {
      const ids = await logPlanItem(item, toLocalDate(), config ?? undefined, engineVersionId);
      if (ids.length) {
        showFoodLogUndo('Tillagt i dagboken', userId, ids);
      } else {
        toast.info('Planraden är redan loggad');
      }
    }, 'Kunde inte logga planraden');
  }

  function remove(item: PlanItem) {
    void mutate(async () => {
      const { error } = await supabase.from('meal_plan_items').delete().eq('id', item.id);
      if (error) throw error;
      toast.success('Borttagen från planen');
    }, 'Kunde inte ta bort planraden');
  }

  return (
    <div className="space-y-6 px-4 py-6 md:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title font-semibold tracking-tight">Veckoplan</h1>
        <Button type="button" variant="outline" disabled={busy || !plan} onClick={() => {
          if (!userId) return;
          void mutate(async () => {
            const count = await copyPreviousWeek(userId, week);
            if (count) toast.success(`${count} ${count === 1 ? 'rad kopierad' : 'rader kopierade'}`);
            else toast.info('Det finns inga nya rader att kopiera från förra veckan');
          }, 'Kunde inte kopiera förra veckan');
        }}>
          <Copy className="mr-2 h-4 w-4" aria-hidden="true" /> Kopiera förra veckan
        </Button>
      </header>

      <div className="flex items-center justify-between rounded-2xl bg-surface shadow-card">
        <Button type="button" variant="ghost" size="icon" aria-label="Visa föregående vecka"
          disabled={busy} onClick={() => changeWeek(-7)}><ChevronLeft className="h-5 w-5" /></Button>
        <p className="px-2 text-center text-sm font-medium" aria-live="polite">{formatLogDate(week)} – {formatLogDate(dates[6])}</p>
        <Button type="button" variant="ghost" size="icon" aria-label="Visa nästa vecka"
          disabled={busy} onClick={() => changeWeek(7)}><ChevronRight className="h-5 w-5" /></Button>
      </div>

      {!current ? <p role="status" className="text-sm text-muted-foreground">Laddar veckoplanen …</p> : !plan ? (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-warning">Veckoplanen kunde inte hämtas.</p>
          <Button type="button" variant="outline" onClick={refresh}>Försök igen</Button>
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {dates.map((date, day) => (
              <section key={date} aria-label={formatLogDate(date)} className="min-w-0 overflow-hidden rounded-3xl bg-card shadow-card">
                <header className="border-b px-4 pb-3 pt-4">
                  <h2 className="text-base font-semibold">{formatLogDate(date)}</h2>
                  {!pointsPaused && <p className="text-xs text-muted-foreground">
                    {formatPoints(totals[day])}{dailyBudget != null ? ` av ${formatPoints(dailyBudget)}` : ''} poäng
                  </p>}
                </header>
                <div className="divide-y">
                  {meals.map(([meal, label]) => {
                    const rows = plan.items.filter((item) => item.day_of_week === day && item.meal_type === meal);
                    return (
                      <div key={meal} className="px-3">
                        <div className="flex items-center justify-between">
                          <h3 className="px-1 text-sm font-medium">{label}</h3>
                          <Button type="button" variant="ghost" size="icon" className="shrink-0 text-brand"
                            disabled={busy} aria-label={`Lägg till ${label.toLocaleLowerCase('sv-SE')} ${formatLogDate(date)}`}
                            onClick={(event) => {
                              addButton.current = event.currentTarget;
                              writeId.current = createLogWriteId();
                              setSlot({ context: { date, meal }, day });
                            }}><Plus className="h-4 w-4" /></Button>
                        </div>
                        {rows.length > 0 && <ul className="space-y-2 pb-3">
                          {rows.map((item) => (
                            <li key={item.id} className="rounded-xl bg-muted px-3 pt-2">
                              <p className="break-words text-sm font-medium">{item.name}</p>
                              {item.diary_rows?.length === 1 && !item.saved_meal_id && (
                                <p className="text-xs text-muted-foreground">
                                  {item.diary_rows[0].quantity.toLocaleString('sv-SE')} {item.diary_rows[0].unit === 'serving'
                                    ? (item.diary_rows[0].quantity === 1 ? 'portion' : 'portioner')
                                    : item.diary_rows[0].unit === 'piece' ? 'st' : item.diary_rows[0].unit}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center justify-between">
                                {date <= today && <Button type="button" variant="ghost" disabled={busy}
                                  className="px-1 text-brand" aria-label={`Logga ${item.name}`} onClick={() => log(item)}>Logga</Button>}
                                <Button type="button" variant="ghost" size="icon" disabled={busy}
                                  className="ml-auto text-muted-foreground" aria-label={`Ta bort ${item.name} från planen`}
                                  onClick={() => remove(item)}><Trash2 className="h-4 w-4" /></Button>
                              </div>
                            </li>
                          ))}
                        </ul>}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
          <PlanShoppingList key={`${userId}:${week}`} planId={plan.id} items={plan.items} />
        </>
      )}
      {slot && userId && <PlanPicker context={slot.context} userId={userId} onSave={add} onClose={() => {
        setSlot(undefined);
        requestAnimationFrame(() => addButton.current?.focus());
      }} />}
    </div>
  );
}
