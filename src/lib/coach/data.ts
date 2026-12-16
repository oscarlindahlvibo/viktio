import { supabase } from '@/lib/supabase/client';
import { shiftLocalDate, toLocalDate } from '@/lib/dates';
import { goalPolicy, type PauseReason } from '@/lib/safety';
import type { Profile } from '@/lib/types';
import { GLASS_ML } from '@/lib/lifestyle';
import { routineStatuses, type RoutinePreferences } from '@/lib/routines';
import { decide, PRIVATE_SUPPORT_ID, REPEAT_DAYS, type CoachContext, type CoachEvent, type CoachImpression } from './decide';
import type { ReflectionData } from './week';


type CoachProfile = Profile & Partial<RoutinePreferences> & { points_paused?: boolean; pause_reason?: PauseReason };

export function coachPause(profile: CoachProfile | null, now: Date) {
  const policy = goalPolicy({
    dateOfBirth: profile?.date_of_birth,
    heightCm: profile?.height_cm,
    weightKg: profile?.current_weight_kg,
    targetWeightKg: profile?.target_weight_kg,
    sex: profile?.sex,
    activity: profile?.activity_level ?? 'moderate',
    today: now,
  });
  return { pointsPaused: !policy.allowed || profile?.points_paused !== false, pauseReason: profile?.pause_reason };
}

export function coachRoutinePreferences(profile: Partial<RoutinePreferences>): RoutinePreferences {
  return {
    routine_keys: profile.routine_keys ?? [],
    routine_water_glasses: profile.routine_water_glasses ?? 6,
    routine_sleep_start: profile.routine_sleep_start ?? '22:00',
    routine_sleep_end: profile.routine_sleep_end ?? '23:00',
  };
}

export async function reserveCoachMessage(userId: string, context: Omit<CoachContext, 'history'>) {
  // A care referral is available without a read or a write of sensitive history.
  const immediate = decide({ ...context, history: [] });
  if (!immediate || immediate.id === PRIVATE_SUPPORT_ID) return immediate;
  const today = toLocalDate(context.now);

  for (let attempt = 0; attempt < 2; attempt++) {
    const { data, error } = await supabase.from('coach_impressions').select('local_day,event_kind,message_id')
      .eq('user_id', userId).gte('local_day', shiftLocalDate(today, -(REPEAT_DAYS - 1)));
    if (error) throw error;
    const message = decide({ ...context, history: (data ?? []) as CoachImpression[] });
    if (!message) return null;
    const reservation = await supabase.rpc('reserve_coach_impression', {
      p_day: today, p_event: context.event.kind, p_message: message.id,
    });
    if (reservation.error) throw reservation.error;
    if (reservation.data === true) return message;
  }
  return null;
}

export async function loadCoachSignals(userId: string, date: string, preferences: RoutinePreferences, event: CoachEvent) {
  const wantsReturn = event.kind === 'return';
  const [checkin, food, movement] = await Promise.all([
    supabase.from('daily_checkins').select('date,water_ml,sleep_quality,routine_walk_done,routine_sleep_done,routine_vegetables_done')
      .eq('user_id', userId).lte('date', date).order('date', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('food_log').select('logged_at').eq('user_id', userId).lte('logged_at', date)
      .order('logged_at', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('activity_log').select('logged_at,duration_min').eq('user_id', userId)
      .or('source.is.null,source.not.like.health%').lte('logged_at', date).order('logged_at', { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (checkin.error || food.error || movement.error) throw checkin.error ?? food.error ?? movement.error;
  const current = checkin.data?.date === date ? checkin.data : null;
  const foodLogged = food.data?.logged_at === date;
  const water = current && typeof current.water_ml === 'number'
    ? { ml: current.water_ml, goalMl: preferences.routine_water_glasses * GLASS_ML } : undefined;

  return {
    water,
    sleep: { quality: current?.sleep_quality, windowStart: preferences.routine_sleep_start, windowEnd: preferences.routine_sleep_end },
    training: movement.data?.logged_at === date ? { minutes: movement.data.duration_min } : undefined,
    routines: routineStatuses(preferences, [], current ?? {}, foodLogged, {}),
    lastLoggedDay: wantsReturn
      ? [checkin.data?.date, food.data?.logged_at, movement.data?.logged_at].filter((value): value is string => !!value).sort().pop() : undefined,
  };
}

async function pagedRows<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await read(offset, offset + pageSize - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) return rows;
  }
}

export async function loadReflectionData(userId: string, start: string, end: string): Promise<ReflectionData> {
  const query = (table: string, columns: string) => supabase.from(table).select(columns).eq('user_id', userId).order('id');
  const range = (table: string, columns: string, column: string) => query(table, columns).gte(column, start).lte(column, end);

  const [food, checkins, movement, habits, habitLogs] = await Promise.all([
    pagedRows<ReflectionData['food'][number]>((from, to) => range('food_log', 'logged_at', 'logged_at').range(from, to).returns<ReflectionData['food']>()),
    pagedRows<ReflectionData['checkins'][number]>((from, to) => range('daily_checkins',
      'date,water_ml,routine_walk_done,routine_sleep_done,routine_vegetables_done', 'date').range(from, to).returns<ReflectionData['checkins']>()),
    pagedRows<ReflectionData['movement'][number]>((from, to) => range('activity_log', 'logged_at,source,duration_min', 'logged_at')
      .range(from, to).returns<ReflectionData['movement']>()),
    pagedRows<ReflectionData['habits'][number]>((from, to) => query('habits', 'id,name').eq('active', true)
      .range(from, to).returns<ReflectionData['habits']>()),
    pagedRows<ReflectionData['habitLogs'][number]>((from, to) => range('habit_logs', 'date,habit_id', 'date')
      .range(from, to).returns<ReflectionData['habitLogs']>()),
  ]);
  return { food, checkins, movement, habits, habitLogs };
}
