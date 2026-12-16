import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/auth-provider';
import type { DailyCheckin, Habit } from '@/lib/types';
import type { RoutineCheckins, RoutinePreferences } from '@/lib/routines';

type Checkin = Partial<DailyCheckin> & RoutineCheckins;

export function useLifestyle(date: string) {
  const { user, profile, refreshProfile } = useAuth();
  const userId = user?.id;
  const scope = `${userId}:${date}`;
  const currentScope = useRef(scope);
  currentScope.current = scope;
  const [day, setDay] = useState<{ scope: string; checkin: Checkin; habits: Habit[]; habitsDone: Record<string, boolean> }>();
  const [errorScope, setErrorScope] = useState<string>();
  const [savingScope, setSavingScope] = useState<string>();
  const write = useRef<string | null>(null);
  const loaded = day?.scope === scope ? day : undefined;
  const preferences = profile && profile.id === userId ? profile as typeof profile & Partial<RoutinePreferences> : null;

  const load = useCallback(async () => {
    if (!userId) return;
    const [c, h, l] = await Promise.all([
      supabase.from('daily_checkins').select('*').eq('user_id', userId).eq('date', date).maybeSingle(),
      supabase.from('habits').select('*').eq('user_id', userId).eq('active', true).order('created_at'),
      supabase.from('habit_logs').select('habit_id').eq('user_id', userId).eq('date', date),
    ]);
    if (currentScope.current !== scope) return;
    if (c.error || h.error || l.error) {
      setErrorScope(scope);
      return;
    }
    setErrorScope(undefined);
    setDay({
      scope,
      checkin: c.data ?? {},
      habits: h.data ?? [],
      habitsDone: Object.fromEntries((l.data ?? []).map(({ habit_id }) => [habit_id, true])),
    });
  }, [userId, date, scope]);

  useEffect(() => { void load(); }, [load]);

  async function save(operation: () => PromiseLike<{ error: unknown }>, reload = load) {
    if (!userId || !loaded || write.current === scope) return false;
    write.current = scope;
    setSavingScope(scope);
    try {
      const { error } = await operation();
      if (error) throw error;
      await reload();
      return true;
    } catch {
      toast.error('Kunde inte spara. Försök igen.');
      return false;
    } finally {
      if (write.current === scope) {
        write.current = null;
        setSavingScope(undefined);
      }
    }
  }

  return {
    checkin: loaded?.checkin ?? {},
    habits: loaded?.habits ?? [],
    habitsDone: loaded?.habitsDone ?? {},
    preferences: {
      routine_keys: preferences?.routine_keys ?? [],
      routine_water_glasses: preferences?.routine_water_glasses ?? 6,
      routine_sleep_start: preferences?.routine_sleep_start ?? '22:00',
      routine_sleep_end: preferences?.routine_sleep_end ?? '23:00',
    },
    loading: !loaded,
    failed: errorScope === scope,
    saving: savingScope === scope,
    reload: load,
    updateCheckin: (patch: Checkin) => save(() => supabase.from('daily_checkins')
      .upsert({ user_id: userId, date, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'user_id,date' })),
    toggleHabit: (id: string) => save(() => loaded?.habitsDone[id]
      ? supabase.from('habit_logs').delete().eq('user_id', userId!).eq('habit_id', id).eq('date', date)
      : supabase.from('habit_logs').insert({ habit_id: id, user_id: userId, date })),
    addHabit: (name: string, icon?: string) => name.trim()
      ? save(() => supabase.from('habits').insert({ user_id: userId, name: name.trim(), icon: icon ?? '✅' }))
      : Promise.resolve(false),
    removeHabit: (id: string) => save(() => supabase.from('habits').update({ active: false }).eq('user_id', userId!).eq('id', id)),
    savePreferences: (patch: RoutinePreferences) => save(
      () => supabase.from('profiles').update(patch).eq('id', userId!).select('id').single(), refreshProfile,
    ),
  };
}
