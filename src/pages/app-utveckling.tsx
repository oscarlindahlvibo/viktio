import { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { GoalCard } from '@/components/progress/goal-card';
import { MeasurementCard } from '@/components/progress/measurement-card';
import { MilestoneCard } from '@/components/progress/milestone-card';
import { card, longDate, numberFormat } from '@/components/progress/presentation';
import { DecimalField, ProgressDialog } from '@/components/progress/progress-dialog';
import { WeeklySummary } from '@/components/progress/weekly-summary';
import { WeightChart } from '@/components/progress/weight-chart';
import { useAuth } from '@/components/providers/auth-provider';
import { usePointsPause } from '@/components/safety/use-points-pause';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toLocalDate } from '@/lib/dates';
import { updateWeightAndGoals } from '@/lib/goals';
import { progressMilestones, progressMovement, progressStreak, stepsPerDay, type SleepByDay } from '@/lib/progress/activity';
import { loadProgressData, type ProgressData } from '@/lib/progress/data';
import { measureKinds, measurementHistory } from '@/lib/progress/measurements';
import { parsePositiveDecimal } from '@/lib/progress/number';
import { forecastWeightGoal, weightGoalProgress } from '@/lib/progress/weight';
import { GOAL_BLOCK_TEXT, goalPolicy, positiveNumber } from '@/lib/safety';
import { exportWeightToHealth } from '@/lib/health/export';
import { supabase } from '@/lib/supabase/client';

export default function ProgressPage() {
  const { user } = useAuth();
  return user && <ProgressView key={user.id} userId={user.id} />;
}

function ProgressView({ userId }: { userId: string }) {
  const { profile, refreshProfile } = useAuth();
  const { pointsPaused } = usePointsPause();
  const [data, setData] = useState<ProgressData | null>(null);
  const [readError, setReadError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [deleting, setDeleting] = useState<string | null>(null);
  const today = toLocalDate();

  useEffect(() => {
    const controller = new AbortController();
    loadProgressData(userId, controller.signal).then((result) => {
      if (!controller.signal.aborted) {
        setData(result);
        setReadError(false);
      }
    }).catch(() => {
      if (!controller.signal.aborted) setReadError(true);
    });
    return () => controller.abort();
  }, [userId, revision]);

  const summary = useMemo(() => {
    if (!data) return null;
    const history = measurementHistory(data.measurements, data.legacyMeasurements, data.weights, today);
    const weights = data.weights.map(({ logged_at, weight_kg }) => ({ date: toLocalDate(new Date(logged_at)), value: weight_kg }))
      .filter(({ date, value }) => date <= today && positiveNumber(value));
    const movement = progressMovement(data.activities, data.training, data.outdoor).filter(({ date }) => date <= today);
    const steps = stepsPerDay(data.activities, data.checkins);
    const loggedDates = new Set([
      ...data.food.map(({ logged_at }) => logged_at),
      ...data.checkins.map(({ date }) => date),
      ...weights.map(({ date }) => date),
      ...movement.map(({ date }) => date),
      ...history.flatMap(({ series }) => series.map(({ date }) => date)),
    ]);
    const activeDates = [...loggedDates, ...[...steps].filter(([, count]) => count > 0).map(([date]) => date)];
    const sleepByDay: SleepByDay = Object.fromEntries(data.checkins
      .filter(({ sleep_hours }) => positiveNumber(sleep_hours))
      .map(({ date, sleep_hours }) => [date, Math.round(Number(sleep_hours) * 60)]));
    return { history, weights, movement, steps, sleepByDay, loggedDates, streak: progressStreak(today, activeDates) };
  }, [data, today]);

  function reload() {
    setReadError(false);
    setRevision((value) => value + 1);
  }

  const savedProfile = profile?.id === userId ? profile : null;
  const profileWeight = positiveNumber(savedProfile?.current_weight_kg) ? savedProfile.current_weight_kg : null;
  const start = summary?.weights[0]?.value ?? profileWeight;
  const current = summary?.weights.at(-1)?.value ?? profileWeight;
  const policyInput = {
    today: new Date(),
    dateOfBirth: savedProfile?.date_of_birth,
    heightCm: savedProfile?.height_cm,
    weightKg: current,
    sex: savedProfile?.sex,
    activity: savedProfile?.activity_level ?? 'moderate',
  };
  const showWeightGoals = !pointsPaused && goalPolicy(policyInput).allowed;
  const target = showWeightGoals && positiveNumber(savedProfile?.target_weight_kg) ? savedProfile.target_weight_kg : null;
  const progress = start != null && current != null && target != null ? weightGoalProgress(start, current, target) : null;
  const forecast = summary && start != null && current != null && target != null
    ? forecastWeightGoal(summary.weights, current, target, start, today)
    : null;

  async function saveWeight(form: FormData) {
    const weight = parsePositiveDecimal(form.get('weight'));
    const waist = parsePositiveDecimal(form.get('waist'), 500);
    if (weight == null) throw new Error('Ange en giltig vikt i kg.');
    if (String(form.get('waist') ?? '').trim() && waist == null) throw new Error('Ange ett midjemått över 0 och högst 500 cm.');
    const { data: saved, error } = await supabase.from('weight_entries').insert({
      user_id: userId, weight_kg: weight, waist_cm: waist, note: String(form.get('note') ?? '').trim() || null,
    }).select('logged_at').single();
    if (error) throw new Error('Kunde inte spara vikten. Försök igen.');
    reload();
    void exportWeightToHealth({ userId, weightKg: weight, loggedAt: saved.logged_at });
    try {
      await updateWeightAndGoals(userId, weight);
      await refreshProfile();
      toast.success('Vikten är sparad.');
    } catch {
      toast.info('Vikten är sparad. Profilen eller målen kunde inte uppdateras.');
    }
  }

  async function saveTarget(form: FormData) {
    const goal = parsePositiveDecimal(form.get('target'));
    if (goal == null) throw new Error('Ange en giltig målvikt i kg.');
    const policy = goalPolicy({ ...policyInput, today: new Date(), targetWeightKg: goal });
    if (policy.reason) throw new Error(GOAL_BLOCK_TEXT[policy.reason]);
    if (!showWeightGoals) throw new Error('Viktmålet är pausat.');
    const { error } = await supabase.from('profiles').update({ target_weight_kg: goal })
      .eq('id', userId).select('id').single();
    if (error) throw new Error('Kunde inte spara målvikten. Försök igen.');
    await refreshProfile();
    toast.success('Målvikten är sparad.');
  }

  async function saveMeasurement(form: FormData) {
    const kind = measureKinds.find(({ kind }) => kind === form.get('kind'))?.kind;
    const value = parsePositiveDecimal(form.get('value'), 500);
    if (!kind || value == null) throw new Error('Välj ett mått och ange ett värde över 0 och högst 500 cm.');
    const { error } = await supabase.from('body_measurements').insert({ user_id: userId, kind, value_cm: value });
    if (error) throw new Error('Kunde inte spara måttet. Försök igen.');
    reload();
    toast.success('Måttet är sparat.');
  }

  async function deleteWeight(id: string) {
    if (deleting || !window.confirm('Vill du ta bort viktregistreringen?')) return;
    setDeleting(id);
    try {
      const { error } = await supabase.from('weight_entries').delete().eq('user_id', userId).eq('id', id);
      if (error) throw error;
      reload();
      toast.success('Registreringen är borttagen.');
    } catch {
      toast.error('Kunde inte ta bort viktregistreringen.');
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 pb-8 pt-5">
      <h1 className="mb-4 text-[2rem] font-semibold leading-tight tracking-tight">Framsteg</h1>
      {readError && (
        <div role="alert" className={`${card} mb-4 flex flex-wrap items-center justify-between gap-2 text-sm`}>
          <p>Kunde inte läsa framstegen.</p>
          <Button variant="outline" type="button" onClick={reload}>Försök igen</Button>
        </div>
      )}
      {!data && !readError && <p role="status" className="text-sm text-muted-foreground">Laddar framsteg…</p>}
      {data && summary && <div className="space-y-4">
        <GoalCard start={start} current={current} target={target} progress={progress} forecast={forecast} canSetTarget={showWeightGoals}
          weightAction={
            <ProgressDialog title="Logga vikt" description="Registrera en viktmätning för idag." onSave={saveWeight}
              trigger={<Button type="button" className="min-h-11 gap-1.5 rounded-xl"><Plus size={16} aria-hidden />Uppdatera vikt</Button>}>
              <DecimalField name="weight" label="Vikt (kg)" required />
              <DecimalField name="waist" label="Midja (cm) – frivilligt" />
              <label className="block space-y-1 text-sm font-medium">
                <span>Anteckning – frivilligt</span>
                <Input name="note" className="h-11" />
              </label>
            </ProgressDialog>
          }
          targetAction={
            <ProgressDialog title={target == null ? 'Sätt målvikt' : 'Ändra målvikt'}
              description="Målvikten visas i ditt målkort och i viktkurvan." onSave={saveTarget}
              trigger={<Button type="button" variant="ghost" className="min-h-11 gap-1.5 rounded-xl px-2">
                <Pencil size={14} aria-hidden />{target == null ? 'Sätt målvikt' : 'Ändra mål'}
              </Button>}>
              <DecimalField name="target" label="Målvikt (kg)" placeholder={target == null ? undefined : numberFormat.format(target)} required />
            </ProgressDialog>
          }
        />
        <WeightChart weights={summary.weights} today={today} target={target} />
        <MeasurementCard history={summary.history}
          action={
            <ProgressDialog title="Logga kroppsmått" description="Registrera ett mått för idag." onSave={saveMeasurement}
              trigger={<Button type="button" variant="outline" className="min-h-11 gap-1.5 rounded-xl"><Plus size={16} aria-hidden />Logga mått</Button>}>
              <label className="block space-y-1 text-sm font-medium">
                <span>Typ av mått</span>
                <select name="kind" className="h-11 w-full rounded-md border border-input bg-background px-3 text-base md:text-sm">
                  {measureKinds.map(({ kind, label }) => <option key={kind} value={kind}>{label}</option>)}
                </select>
              </label>
              <DecimalField name="value" label="Mått (cm)" required />
            </ProgressDialog>
          }
        />
        <WeeklySummary today={today} food={data.food} movement={summary.movement} loggedDates={summary.loggedDates}
          steps={summary.steps} pointsPaused={!showWeightGoals} sleepByDay={summary.sleepByDay} />
        <MilestoneCard streak={summary.streak} milestones={progressMilestones(summary.weights, start, summary.movement)} pointsPaused={!showWeightGoals} />
        {data.weights.length > 0 && (
          <details className={card}>
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">Senaste viktregistreringarna</summary>
            <ul className="divide-y divide-border">
              {data.weights.slice(-5).reverse().map(({ id, logged_at, weight_kg, waist_cm, note }) => (
                <li key={id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{numberFormat.format(weight_kg)} kg</p>
                    <p className="text-xs text-muted-foreground">
                      {longDate.format(new Date(logged_at))}{positiveNumber(waist_cm) && ` · Midja ${numberFormat.format(waist_cm)} cm`}
                    </p>
                    {note && <p className="break-words text-xs text-muted-foreground">{note}</p>}
                  </div>
                  <button type="button" onClick={() => void deleteWeight(id)} disabled={deleting != null}
                    aria-label={`Ta bort viktregistreringen från ${longDate.format(new Date(logged_at))}`}
                    className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-muted">
                    <Trash2 size={16} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>}
    </div>
  );
}
