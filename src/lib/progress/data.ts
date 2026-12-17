import { supabase } from '@/lib/supabase/client';
import type { Activity, Checkin, FoodDay, Outdoor, Training } from './activity';
import type { BodyMeasurement, LegacyMeasurement, ProgressWeight } from './measurements';

export async function loadProgressData(userId: string, signal: AbortSignal) {
  async function rows<T>(table: string, columns: string, completedOnly = false) {
    const result: T[] = [];
    const size = 500;
    for (let offset = 0; ; offset += size) {
      let query = supabase.from(table).select(columns).eq('user_id', userId).order('id');
      if (completedOnly) query = query.not('finished_at', 'is', null);
      const { data, error } = await query.range(offset, offset + size - 1).abortSignal(signal).returns<T[]>();
      if (error) throw error;
      result.push(...data);
      if (data.length < size) return result;
    }
  }

  const [weights, measurements, legacyMeasurements, food, checkins, activities, training, outdoor] = await Promise.all([
    rows<ProgressWeight>('weight_entries', 'id,logged_at,weight_kg,waist_cm,note'),
    rows<BodyMeasurement>('body_measurements', 'kind,value_cm,logged_at'),
    rows<LegacyMeasurement>('measurements', 'logged_at,waist_cm,hip_cm,chest_cm,arm_cm,thigh_cm'),
    rows<FoodDay>('food_log', 'logged_at,points'),
    rows<Checkin>('daily_checkins', 'date,steps,sleep_hours'),
    rows<Activity>('activity_log', 'id,logged_at,duration_min,source,activity'),
    rows<Training>('training_sessions', 'started_at,activity_log_id,duration_min,active_seconds', true),
    rows<Outdoor>('outdoor_sessions', 'id,started_at,moving_seconds,distance_m'),
  ]);

  weights.sort((a, b) => Date.parse(a.logged_at) - Date.parse(b.logged_at));
  return { weights, measurements, legacyMeasurements, food, checkins, activities, training, outdoor };
}

export type ProgressData = Awaited<ReturnType<typeof loadProgressData>>;
