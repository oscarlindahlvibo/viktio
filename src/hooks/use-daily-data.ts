
import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/auth-provider';
import type { FoodLogEntry, UserGoal, ActivityLogEntry } from '@/lib/types';
import { loadActivePointEngine, POINT_ENGINE_CHANGED } from '@/lib/api';
import type { PointEngineConfig } from '@/lib/types';

const EMPTY_FOOD_LOG: FoodLogEntry[] = [];
const EMPTY_ACTIVITY_LOG: ActivityLogEntry[] = [];

export function useDailyData(date: string) {
  const { user, profile } = useAuth();
  const request = useRef(0);
  const [snapshot, setSnapshot] = useState<{
    date: string;
    userId: string;
    logEntries: FoodLogEntry[];
    activityEntries: ActivityLogEntry[];
    goal: UserGoal | null;
  }>();
  const userId = user?.id;

  const loadData = useCallback(async () => {
    if (!userId) return;
    const version = ++request.current;

    const [logRes, activityRes, goalRes] = await Promise.all([
      supabase
        .from('food_log')
        .select('*')
        .eq('user_id', userId)
        .eq('logged_at', date)
        .order('created_at', { ascending: true }),
      supabase
        .from('activity_log')
        .select('*')
        .eq('user_id', userId)
        .eq('logged_at', date)
        .order('created_at', { ascending: true }),
      supabase
        .from('user_goals')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle(),
      loadActivePointEngine().catch(() => null),
    ]);

    if (version !== request.current) return;
    setSnapshot((previous) => {
      const current = previous?.date === date && previous.userId === userId ? previous : null;
      return {
        date, userId,
        logEntries: logRes.error ? current?.logEntries ?? [] : (logRes.data as FoodLogEntry[]) ?? [],
        activityEntries: activityRes.error ? current?.activityEntries ?? [] : (activityRes.data as ActivityLogEntry[]) ?? [],
        goal: goalRes.error ? current?.goal ?? null : (goalRes.data as UserGoal) ?? null,
      };
    });
  }, [userId, date]);

  useEffect(() => {
    void loadData();
    const refresh = () => { void loadData(); };
    window.addEventListener(POINT_ENGINE_CHANGED, refresh);
    window.addEventListener('focus', refresh);
    return () => { request.current++; window.removeEventListener(POINT_ENGINE_CHANGED, refresh); window.removeEventListener('focus', refresh); };
  }, [loadData, profile]);

  const current = snapshot?.date === date && snapshot.userId === userId ? snapshot : null;
  return {
    logEntries: current?.logEntries ?? EMPTY_FOOD_LOG,
    activityEntries: current?.activityEntries ?? EMPTY_ACTIVITY_LOG,
    goal: current?.goal ?? null,
    loading: current === null,
    reload: loadData,
  };
}

export function usePointEngineConfig() {
  const [config, setConfig] = useState<PointEngineConfig | null>(null);
  const [engineVersionId, setEngineVersionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const engine = await loadActivePointEngine();
        if (!active) return;
        setConfig(engine.config);
        setEngineVersionId(engine.engineVersionId);
      } catch {
        // Missing configuration remains explicit; database writes revalidate the active engine.
      } finally {
        if (active) setLoading(false);
      }
    };
    void refresh();
    const timer = setInterval(() => { void refresh(); }, 30_000);
    window.addEventListener('focus', refresh);
    return () => { active = false; clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);

  return { config, engineVersionId, loading };
}

export function useGoals() {
  const { user } = useAuth();
  const [goal, setGoal] = useState<UserGoal | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setGoal(null); setLoading(false); return; }
    let active = true;
    const refresh = () => {
      void supabase.from('user_goals').select('*').eq('user_id', user.id).maybeSingle()
        .then(({ data, error }) => {
          if (!active) return;
          if (!error) setGoal(data as UserGoal);
          setLoading(false);
        });
    };
    refresh();
    window.addEventListener(POINT_ENGINE_CHANGED, refresh);
    window.addEventListener('focus', refresh);
    return () => { active = false; window.removeEventListener(POINT_ENGINE_CHANGED, refresh); window.removeEventListener('focus', refresh); };
  }, [user]);

  return { goal, loading };
}

export type MealTotals = {
  points: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export function calculateMealTotals(entries: FoodLogEntry[]): MealTotals {
  return entries.reduce(
    (acc, e) => ({
      points: acc.points + e.points,
      kcal: acc.kcal + e.kcal,
      protein: acc.protein + e.protein_g,
      carbs: acc.carbs + e.carbohydrate_g,
      fat: acc.fat + e.fat_g,
      fiber: acc.fiber + e.fiber_g,
    }),
    { points: 0, kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  );
}

export function groupByMeal(entries: FoodLogEntry[]) {
  return {
    breakfast: entries.filter((e) => e.meal_type === 'breakfast'),
    lunch: entries.filter((e) => e.meal_type === 'lunch'),
    dinner: entries.filter((e) => e.meal_type === 'dinner'),
    snack: entries.filter((e) => e.meal_type === 'snack'),
  };
}

export const MEAL_LABELS: Record<string, string> = {
  breakfast: 'Frukost',
  lunch: 'Lunch',
  dinner: 'Middag',
  snack: 'Mellanmål',
};

export const MEAL_ICONS: Record<string, string> = {
  breakfast: '🌅',
  lunch: '☀️',
  dinner: '🌙',
  snack: '🍎',
};
