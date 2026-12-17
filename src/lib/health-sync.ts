import { Capacitor } from '@capacitor/core';
import { Health, type HealthDataType, type HealthSample } from '@capgo/capacitor-health';
import { shiftLocalDate, toLocalDate } from '@/lib/dates';
import { importWeights, summarizeHealthActivity, type HealthWindow } from '@/lib/health/import';
import { healthPreferences, markHealthSynced } from '@/lib/health/preferences';
import { supabase } from '@/lib/supabase/client';

export { stepKcal, STEP_BASELINE } from '@/lib/health/import';

export const healthPlatformName = () => (Capacitor.getPlatform() === 'android' ? 'Health Connect' : 'Apple Hälsa');

export async function isHealthAvailable(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    return (await Health.isAvailable()).available;
  } catch {
    return false;
  }
}

async function read(dataType: HealthDataType, range: HealthWindow): Promise<HealthSample[]> {
  const limit = 20_000;
  const { samples } = await Health.readSamples({ dataType, startDate: range.start, endDate: range.end, limit });
  if (samples.length >= limit) throw new Error('För många hälsomätningar för en synkronisering.');
  return samples;
}

type SyncResult = { days: number; weights: number; missingPermission: boolean };
const pending = new Map<string, Promise<SyncResult>>();

export function syncHealth(userId: string, weightKg: number): Promise<SyncResult> {
  const current = pending.get(userId);
  if (current) return current;
  const sync = importHealth(userId, weightKg).finally(() => pending.delete(userId));
  pending.set(userId, sync);
  return sync;
}

async function importHealth(userId: string, weightKg: number): Promise<SyncResult> {
  const prefs = healthPreferences(userId);
  const empty = { days: 0, weights: 0, missingPermission: false };
  const types: HealthDataType[] = [];
  if (prefs.steps) types.push('steps');
  if (prefs.weight) types.push('weight');
  if (prefs.activity) types.push('calories');
  if (!types.length || !(await isHealthAvailable())) return empty;

  const readTypes = Capacitor.getPlatform() === 'android'
    ? (await Health.checkAuthorization({ read: types })).readAuthorized
    : types;
  if (!readTypes.length) return { ...empty, missingPermission: true };

  const now = new Date();
  const start = new Date(`${shiftLocalDate(toLocalDate(now), -6)}T00:00:00`);
  const range = { start: start.toISOString(), end: now.toISOString() };
  const [steps, weights, energy] = await Promise.all([
    readTypes.includes('steps') ? read('steps', range) : [],
    readTypes.includes('weight') ? read('weight', range) : [],
    readTypes.includes('calories') ? read('calories', range) : [],
  ]);
  const sessionParams = { p_user: userId, p_start: range.start, p_end: range.end };
  let sessions: HealthWindow[] = [];
  if (steps.length || energy.length) {
    const { data, error } = await supabase.rpc('health_session_windows', sessionParams);
    if (error) throw error;
    sessions = data;
  }

  const current = healthPreferences(userId);
  const days = summarizeHealthActivity(range, current.steps ? steps : [], current.activity ? energy : [], sessions, weightKg);
  const weightEntries = importWeights(current.weight ? weights : []);
  if (days.length || weightEntries.length) {
    const { data, error: saveError } = await supabase.rpc('save_health_import', {
      ...sessionParams, p_sessions: sessions, p_days: days, p_weights: weightEntries,
    });
    if (saveError) throw saveError;
    markHealthSynced(userId);
    return { days: days.length, weights: data, missingPermission: readTypes.length < types.length };
  }
  return { ...empty, missingPermission: readTypes.length < types.length };
}
