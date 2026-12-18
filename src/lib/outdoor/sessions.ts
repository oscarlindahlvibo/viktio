import { toLocalDate } from '@/lib/dates';
import { supabase } from '@/lib/supabase/client';
import type { OutdoorActivity, Route, Split } from './math';
import type { GuidedRecord } from './guided';

export type OutdoorSession = {
  id: string;
  activity_type: OutdoorActivity;
  started_at: string;
  finished_at: string;
  moving_seconds: number;
  distance_m: number;
  elevation_gain_m: number | null;
  estimated_kcal: number;
  splits: Split[];
  route: Route;
  guided?: GuidedRecord | null;
};

const previewColumns = 'id,activity_type,started_at,moving_seconds,distance_m';
export type OutdoorPreview = Pick<OutdoorSession, 'id' | 'activity_type' | 'started_at' | 'moving_seconds' | 'distance_m'>;

export function saveOutdoorSession(session: OutdoorSession) {
  return supabase.rpc('save_outdoor_session', {
    p_session: session,
    p_logged_at: toLocalDate(new Date(session.started_at)),
  });
}

export async function listOutdoorSessions(userId: string, from: number, limit: number) {
  const { data, error } = await supabase.from('outdoor_sessions').select(previewColumns)
    .eq('user_id', userId).order('started_at', { ascending: false }).order('id', { ascending: false })
    .range(from, from + limit - 1);
  if (error) throw error;
  return data as OutdoorPreview[];
}

/** IDs of guided workouts completed in a plan since it was started on this device. */
export async function completedPlanSessions(userId: string, planId: string, since: string) {
  const { data, error } = await supabase.from('outdoor_sessions').select('guided')
    .eq('user_id', userId).gte('started_at', since).eq('guided->>plan_id', planId).eq('guided->>completed', 'true');
  if (error) throw error;
  return new Set((data as { guided: GuidedRecord }[]).map((row) => row.guided.workout_id));
}

export async function getOutdoorSession(userId: string, id: string) {
  const { data, error } = await supabase.from('outdoor_sessions').select('*')
    .eq('user_id', userId).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as OutdoorSession | null;
}
