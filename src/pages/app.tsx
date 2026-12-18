import { dailyTargets, dietSettings, effectiveDiet, trackingSummary } from '@/lib/diet';
import { FastingRow } from '@/components/diet/fasting-row';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Dumbbell, HeartHandshake, Loader2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { usePointsPause } from '@/components/safety/use-points-pause';
import { PointsPauseControl } from '@/components/safety/points-pause-control';
import { PausedFoodDiary } from '@/components/safety/paused-food-diary';
import { useAuth } from '@/components/providers/auth-provider';
import { useDailyData, usePointEngineConfig, calculateMealTotals, groupByMeal } from '@/hooks/use-daily-data';
import { PointsRing } from '@/components/points-ring';
import { MealTimeline } from '@/components/meal-timeline';
import { DateSelector } from '@/components/date-selector';
import { CopyYesterdayButton, DiaryCopy } from '@/components/food/diary-copy';
import { FOOD_LOG_CHANGED, showFoodLogUndo } from '@/components/food/undo';
import { supabase } from '@/lib/supabase/client';
import { formatPoints } from '@/lib/points';
import { AppSettings } from '@/components/theme/app-settings';
import { LifestyleCard } from '@/components/lifestyle-card';
import { Link } from '@/lib/navigation';
import { shiftLocalDate, toLocalDate } from '@/lib/dates';
import { MEALS, readLogDate } from '@/lib/log-context';
import { mondayOf } from '@/lib/meal-plan';
import { canCopyFoodLog, copyFoodLog, deleteFoodLogRows, getLoggedMeals } from '@/lib/food-log';
import type { MealType } from '@/lib/types';

export default function DashboardPage() {
  const { profile, user } = useAuth();
  const pause = usePointsPause();
  const { pointsPaused } = pause;
  const [params, setParams] = useSearchParams();
  const date = readLogDate(params) ?? toLocalDate();
  const { logEntries, activityEntries, goal, loading, reload } = useDailyData(date);
  const { config, engineVersionId } = usePointEngineConfig();

  const totals = useMemo(() => calculateMealTotals(logEntries), [logEntries]);
  const meals = useMemo(() => groupByMeal(logEntries), [logEntries]);

  const diet = effectiveDiet(dietSettings(goal), profile);
  const targets = dailyTargets(goal, diet);
  const summary = trackingSummary(diet, targets, totals);
  const dailyBudget = goal?.daily_points_budget ?? 30;
  const weeklyPool = goal?.weekly_points_pool ?? 0;
  const usedPoints = totals.points;
  const proteinTarget = diet.tracking_mode === 'points' ? goal?.protein_target_g ?? 0 : targets.protein ?? 0;
  const activeMinutes = activityEntries.reduce((sum, a) => sum + a.duration_min, 0);
  const activityKcal = activityEntries.reduce((sum, a) => sum + a.estimated_kcal, 0);

  const [earlierUsage, setEarlierUsage] = useState<{ date: string; userId: string; points: number }>();
  const userId = user?.id;
  useEffect(() => {
    if (!userId || pointsPaused) return;
    let active = true;
    void supabase.from('food_log').select('points, logged_at').eq('user_id', userId)
      .gte('logged_at', mondayOf(date)).lt('logged_at', date).then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setEarlierUsage(undefined);
          return;
        }
        const byDay = new Map<string, number>();
        for (const entry of data ?? []) {
          byDay.set(entry.logged_at, (byDay.get(entry.logged_at) ?? 0) + entry.points);
        }
        const points = [...byDay.values()].reduce((sum, total) => sum + Math.max(total - dailyBudget, 0), 0);
        setEarlierUsage({ date, userId, points });
      });
    return () => { active = false; };
  }, [userId, date, dailyBudget, logEntries, pointsPaused]);

  const poolLeft = weeklyPool === 0 ? 0
    : earlierUsage?.date === date && earlierUsage.userId === userId
      ? Math.max(weeklyPool - earlierUsage.points - Math.max(usedPoints - dailyBudget, 0), 0)
      : null;

  const [previous, setPrevious] = useState<{ date: string; userId: string; meals: MealType[] }>();
  const [copyUser, setCopyUser] = useState<string>();
  const copyAvailable = Boolean(userId && copyUser === userId);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    void canCopyFoodLog(userId).then((available) => {
      if (active) setCopyUser(available ? userId : undefined);
    });
    return () => { active = false; };
  }, [userId]);
  const [copying, setCopying] = useState(false);
  const copyInFlight = useRef(false);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    void getLoggedMeals(userId, shiftLocalDate(date, -1)).then((meals) => {
      if (active) setPrevious({ date, userId, meals });
    });
    return () => { active = false; };
  }, [date, userId, logEntries]);

  useEffect(() => {
    const refresh = () => { void reload(); };
    window.addEventListener(FOOD_LOG_CHANGED, refresh);
    return () => window.removeEventListener(FOOD_LOG_CHANGED, refresh);
  }, [reload]);

  const handleCopy = async (from: string, to: string, meal?: MealType) => {
    if (!userId || copyInFlight.current) return false;
    copyInFlight.current = true;
    setCopying(true);
    try {
      const result = await copyFoodLog(userId, from, to, meal);
      if (!result) {
        setCopyUser(undefined);
        return false;
      }
      if (!result.count) {
        toast.info('Inga nya rader kopierades');
      } else {
        const message = `${result.count} ${result.count === 1 ? 'rad' : 'rader'} kopierades`;
        if (result.ids.length) showFoodLogUndo(message, userId, result.ids);
        else {
          toast.success(message, { description: 'Kopieringen går inte att ångra här.' });
          window.dispatchEvent(new Event(FOOD_LOG_CHANGED));
        }
      }
      return true;
    } catch {
      toast.error('Kunde inte kopiera måltiderna');
      return false;
    } finally {
      copyInFlight.current = false;
      setCopying(false);
    }
  };

  const handleDeleteEntry = async (id: string) => {
    if (!userId) return;
    try {
      await deleteFoodLogRows(userId, [id]);
      toast.success('Borttagen');
      notifyDiaryChanged();
    } catch {
      toast.error('Kunde inte ta bort');
    }
  };

  const notifyDiaryChanged = () => window.dispatchEvent(new Event(FOOD_LOG_CHANGED));
  const copyYesterday = (meal: MealType) => void handleCopy(shiftLocalDate(date, -1), date, meal);
  const yesterdayMeals = copyAvailable && previous?.date === date && previous.userId === userId
    ? previous.meals : [];

  return (
    <div className="space-y-6 px-4 pb-8 pt-2 md:px-6">
      <DateSelector date={date} onChange={(selected) => {
        setParams((current) => {
          const next = new URLSearchParams(current);
          next.set('date', selected);
          return next;
        }, { replace: true });
      }} />

      {loading ? (
        <div className="flex items-center justify-center py-16" role="status" aria-label="Laddar dagboken">
          <Loader2 className="h-8 w-8 animate-spin text-brand" />
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:grid-rows-[auto_1fr] md:gap-x-8">
          {!pointsPaused && (
            <section aria-label="Dagens mål" className="brand-hero relative isolate overflow-hidden rounded-[2rem] px-4 pt-5 shadow-card md:col-start-1 md:row-start-1 md:self-start">
              <div className="brand-orbit absolute -right-24 -top-16 -z-10 h-80 w-80" aria-hidden="true" />
              <p className="mb-4 text-center text-xs font-semibold uppercase tracking-[.18em] text-hero-accent">Plats för hela din dag</p>
              <PointsRing hero used={summary.used} budget={summary.budget} remaining={summary.remaining} unit={summary.unit} />
              {summary.budget === null && <p className="text-center text-sm text-hero-foreground">Mål saknas · kontrollera profilen</p>}
              {(summary.over ?? 0) > 0 && <p className="mt-2 text-center text-sm text-hero-foreground">{formatPoints(summary.over)} {summary.unit} över dagens mål</p>}
              <dl className="mt-5 grid grid-cols-2 divide-x divide-hero-foreground/20 border-t border-hero-foreground/20 py-4 text-center">
                <div>
                  <dt className="text-xs text-hero-foreground">Loggat · {summary.unit}</dt>
                  <dd className="text-section font-normal">{formatPoints(summary.used)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-hero-foreground">{diet.tracking_mode === 'points' ? 'Veckopool kvar' : 'Energi · kcal'}</dt>
                  <dd className="text-section font-medium text-hero-accent">{diet.tracking_mode === 'points' ? (poolLeft == null ? '–' : formatPoints(poolLeft)) : `${Math.round(totals.kcal)} / ${targets.kcal ?? '–'}`}</dd>
                </div>
              </dl>
              <FastingRow settings={diet} date={date} sex={profile?.sex} />
              <Link href="/app/upplagg" className="mb-3 flex min-h-11 items-center justify-center text-sm font-medium text-hero-accent">Ändra kostupplägg →</Link>
            </section>
          )}
          <section aria-labelledby="diary-heading" className="min-w-0 md:col-start-2 md:row-start-1 md:row-span-2">
            <div className="mb-1 flex min-h-[44px] items-center justify-between">
              <h2 id="diary-heading" className="text-section font-semibold tracking-tight">Dina måltider</h2>
              {copyAvailable && logEntries.length > 0 && (
                <DiaryCopy date={date} busy={copying} onCopy={(destination) => handleCopy(date, destination)} />
              )}
            </div>
            {pointsPaused ? (
              <div className="space-y-3">
                {(Object.keys(MEALS) as MealType[]).map((meal) => (
                  <div key={meal} className="[&_section>button]:min-h-[44px]">
                    <PausedFoodDiary meals={{ [meal]: meals[meal] }} date={date} config={config} engineVersionId={engineVersionId}
                      onDelete={handleDeleteEntry} onAdded={notifyDiaryChanged} />
                    {yesterdayMeals.includes(meal) && (
                      <CopyYesterdayButton meal={meal} disabled={copying} onCopy={copyYesterday} />
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <MealTimeline trackingMode={diet.tracking_mode} key={date} meals={meals} onDelete={handleDeleteEntry} date={date} onUpdated={notifyDiaryChanged}
                yesterdayMeals={yesterdayMeals} copying={copying}
                onCopyYesterday={copyYesterday} />
            )}
          </section>

          <div className="min-w-0 space-y-4 md:col-start-1 md:self-start">
            {!pointsPaused && (
              <div className="rounded-3xl bg-card p-4 shadow-card">
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="font-medium">Protein</span>
                  <span className="font-bold">{Math.round(totals.protein)} / {Math.round(proteinTarget)} g</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-brand motion-safe:transition-all motion-safe:duration-500"
                    style={{ width: `${Math.min(totals.protein / (proteinTarget || 1), 1) * 100}%` }} />
                </div>
              </div>
            )}

            {!pointsPaused && diet.tracking_mode === 'calories' && <div className="space-y-4 rounded-3xl bg-card p-4 shadow-card">{(['carbs', 'fat'] as const).map((key) => <div key={key}><div className="mb-2 flex justify-between text-sm"><span>{key === 'carbs' ? 'Kolhydrater' : 'Fett'}</span><span>{Math.round(totals[key])} / {targets[key] ?? '–'} g</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-category-nutrition" style={{ width: `${Math.min(totals[key] / (targets[key] || 1), 1) * 100}%` }} /></div></div>)}</div>}
            {activityEntries.length > 0 && (
              <div className="flex items-center gap-3 rounded-3xl bg-card p-4 shadow-card">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-muted">
                  <Dumbbell className="h-5 w-5 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Träning</p>
                  <p className="text-xs text-muted-foreground">{Math.round(activeMinutes)} min · {Math.round(activityKcal)} kcal</p>
                </div>
              </div>
            )}

            {!pointsPaused && diet.tracking_mode === 'points' && <LifestyleCard
              date={date}
              pointsUsed={usedPoints}
              pointsBudget={dailyBudget}
              foodLogged={logEntries.length > 0}
              activeMinutes={activeMinutes}
            />}
            <Link href="/app/somn" className="mt-2 inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4">Sömn · nattläge och historik</Link>
          </div>
        </div>
      )}

      <Link href="/app/upplagg" className="inline-flex min-h-11 items-center rounded-xl bg-category-nutrition-soft px-4 text-sm font-medium text-category-nutrition">Välj kostupplägg</Link>
      <section aria-label="Stöd och inställningar" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-3">
        <Link href="/app/coach" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-medium text-muted-foreground hover:bg-muted">
          <HeartHandshake className="h-4 w-4" aria-hidden="true" /> Stöd just nu
        </Link>
        <PointsPauseControl pause={pause} />
        {profile && pause.ageReason === 'birth_date' && (
          <Link href="/app/profil" className="text-sm font-medium text-brand underline underline-offset-4">Ange födelsedatum i profilen</Link>
        )}
        {userId && <AppSettings userId={userId} pointsPaused={pointsPaused} />}
      </section>
    </div>
  );
}
