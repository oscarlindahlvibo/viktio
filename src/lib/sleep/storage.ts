import { supabase } from '@/lib/supabase/client';
import { toLocalDate } from '@/lib/dates';
import { estimateStages, metrics, type SleepSession, type SleepWindow } from './model';
export type Draft = { id: string; userId: string; start: number; last: number; windows: SleepWindow[]; completed: boolean };
const key = (userId: string) => `viktio:sleep:${userId}`;
export function readDraft(userId: string): Draft | null {
  try { const d = JSON.parse(localStorage.getItem(key(userId)) ?? 'null'); return d?.userId === userId && Array.isArray(d.windows) ? d : null; } catch { return null; }
}
export function writeDraft(d: Draft) { localStorage.setItem(key(d.userId), JSON.stringify(d)); }
export function clearDraft(userId: string) { localStorage.removeItem(key(userId)); }
export function sessionFromDraft(d: Draft, end = d.last): SleepSession {
  const windows = end > d.last ? [...d.windows, { at: d.last, duration: end - d.last, activity: null, sound: null, peaks: 0 }] : d.windows;
  const stages = estimateStages(windows), m = metrics(stages, d.start, end);
  return { id: d.id, user_id: d.userId, started_at: new Date(d.start).toISOString(), ended_at: new Date(end).toISOString(),
    wake_date: toLocalDate(new Date(end)), time_in_bed_min: m.bed, sleep_min: m.sleep, quality: m.quality,
    morning_feeling: null, tags: [], stages, sound_events: d.windows.filter(w => w.peaks > 0 && w.sound != null).map(w => ({ at: w.at, level: w.sound!, count: w.peaks })), source: 'night_mode', completed: d.completed };
}
export async function saveDraft(d: Draft) {
  writeDraft(d);
  // Avoid overwriting morning annotations on checkpoint retries.
  const { morning_feeling: _feeling, tags: _tags, ...row } = sessionFromDraft(d);
  const { error } = await supabase.from('sleep_sessions').upsert(row, { onConflict: 'id' });
  if (error) throw error;
}
export async function loadSessions(userId: string): Promise<SleepSession[]> {
  const { data, error } = await supabase.from('sleep_sessions').select('*').eq('user_id', userId).order('ended_at', { ascending: false }).limit(200);
  if (error) throw error;
  return data ?? [];
}
