import { useEffect, useMemo, useRef, useState } from 'react';
import { Dumbbell, HeartHandshake, Loader2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { usePointsPause } from '@/components/safety/use-points-pause';
import { PointsPauseControl } from '@/components/safety/points-pause-control';
import { PausedFoodDiary } from '@/components/safety/paused-food-diary';
import { useAuth } from '@/components/providers/auth-provider';
import { useDailyData, usePointEngineConfig, calculateMealTotals, groupByMeal } from '@/hooks/use-daily-data';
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

  const dailyBudget = goal?.daily_points_budget ?? 30;
  const weeklyPool = goal?.weekly_points_pool ?? 0;
  const usedPoints = totals.points;
  const remainingPoints = Math.max(dailyBudget - usedPoints, 0);
  const proteinTarget = goal?.protein_target_g ?? 0;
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
    <div className="space-y-4 px-4 pb-4 pt-4">
      <DateSelector date={date} onChange={(selected) => {
        setParams((current) => {
          const next = new URLSearchParams(current);
          next.set('date', selected);
          return next;
        }, { replace: true });
      }} />

      {loading ? (
        <div className="flex items-center justify-center py-16" role="status" aria-label="Laddar dagboken">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="space-y-4 xl:grid xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] xl:grid-rows-[auto_1fr] xl:gap-5 xl:space-y-0">
          <div className={pointsPaused ? 'hidden' : 'xl:col-start-2 xl:row-start-1'}>
            {!pointsPaused && (
              <section aria-label="Poängöversikt" className="rounded-2xl border bg-card px-4 py-3">
                <dl className="grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Använda poäng</dt>
                    <dd className="font-bold">{formatPoints(usedPoints)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Kvar av {formatPoints(dailyBudget)}</dt>
                    <dd className="font-bold text-primary">{formatPoints(remainingPoints)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Veckopool kvar</dt>
                    <dd className="font-bold">{poolLeft == null ? '–' : formatPoints(poolLeft)}</dd>
                  </div>
                </dl>
                <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.min(usedPoints / (dailyBudget || 1), 1) * 100}%` }} />
                </div>
              </section>
            )}
          </div>
          <section aria-labelledby="diary-heading" className="min-w-0 xl:col-start-1 xl:row-start-1 xl:row-span-2">
            <div className="mb-1 flex min-h-[44px] items-center justify-between">
              <h2 id="diary-heading" className="text-lg font-bold">Dagbok</h2>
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
              <MealTimeline key={date} meals={meals} onDelete={handleDeleteEntry} date={date} onUpdated={notifyDiaryChanged}
                yesterdayMeals={yesterdayMeals} copying={copying}
                onCopyYesterday={copyYesterday} />
            )}
          </section>

          <div className="min-w-0 space-y-4 xl:col-start-2 xl:row-start-2">
            {!pointsPaused && (
              <div className="rounded-2xl border bg-card p-4">
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="font-medium">Protein</span>
                  <span className="font-bold">{Math.round(totals.protein)} / {Math.round(proteinTarget)} g</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary transition-all duration-500"
                    style={{ width: `${Math.min(totals.protein / (proteinTarget || 1), 1) * 100}%` }} />
                </div>
              </div>
            )}

            {activityEntries.length > 0 && (
              <div className="flex items-center gap-3 rounded-2xl bg-primary-lighter p-4">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary">
                  <Dumbbell className="h-5 w-5 text-primary-foreground" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-primary">Träning</p>
                  <p className="text-xs text-primary">{Math.round(activeMinutes)} min · {Math.round(activityKcal)} kcal</p>
                </div>
              </div>
            )}

            {!pointsPaused && <LifestyleCard
              date={date}
              pointsUsed={usedPoints}
              pointsBudget={dailyBudget}
              foodLogged={logEntries.length > 0}
              activeMinutes={activeMinutes}
            />}
          </div>
        </div>
      )}

      <Link href="/app/coach" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-medium text-primary hover:bg-muted">
        <HeartHandshake className="h-4 w-4" aria-hidden="true" /> Stöd just nu
      </Link>
      <PointsPauseControl pause={pause} />
      {profile && pause.ageReason === 'birth_date' && (
        <Link href="/app/profil" className="text-sm font-medium text-primary underline">Ange födelsedatum i profilen</Link>
      )}
      {userId && <AppSettings userId={userId} pointsPaused={pointsPaused} />}
    </div>
  );
}
