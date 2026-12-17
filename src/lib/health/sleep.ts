import { shiftLocalDate } from '@/lib/dates';
import { supabase } from '@/lib/supabase/client';

export type SleepDay = { date: string; sleepHours: number };

/** Up to seven local calendar dates. Missing sleep entries are omitted. */
export async function readSleepForWeek(userId: string, weekStart: string): Promise<SleepDay[]> {
  const { data, error } = await supabase.from('daily_checkins').select('date,sleep_hours')
    .eq('user_id', userId).gte('date', weekStart).lt('date', shiftLocalDate(weekStart, 7))
    .not('sleep_hours', 'is', null).order('date');
  if (error) throw error;
  return (data ?? []).map((day) => ({ date: day.date, sleepHours: day.sleep_hours }));
}
