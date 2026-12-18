export const WINDOW_MS = 30_000;
export type Phase = 'awake' | 'light' | 'deep' | 'gap';
export type SleepWindow = { at: number; duration: number; activity: number | null; sound: number | null; peaks: number };
// Consecutive windows with the same phase are stored as one span. No raw sensor samples.
export type Stage = { at: number; duration: number; phase: Phase; windows?: [number, number | null, number | null, number][] };
export type SoundEvent = { at: number; level: number; count: number };
export const TAGS = ['Koffein', 'Alkohol', 'Träning', 'Sen måltid', 'Stress'] as const;
export type SleepSession = {
  id: string; user_id: string; started_at: string; ended_at: string; wake_date: string;
  time_in_bed_min: number; sleep_min: number; quality: number | null;
  morning_feeling: 'tired' | 'okay' | 'rested' | null; tags: string[];
  stages: Stage[]; sound_events: SoundEvent[]; source: 'night_mode' | 'manual'; completed: boolean;
};
export function activityLevel(samples: number[]): number | null {
  const valid = samples.filter(Number.isFinite);
  return valid.length ? Math.sqrt(valid.reduce((s, x) => s + x * x, 0) / valid.length) : null;
}
export function estimateStages(windows: SleepWindow[]): Stage[] {
  const result: Stage[] = [];
  let quiet = 0;
  let previous: Phase = 'awake';
  for (const w of windows) {
    if (w.duration <= 0) continue;
    // Missing movement never means sleep. Require two minutes of quiet before deep sleep.
    const gap = w.activity == null;
    const active = !gap && (w.activity! >= 0.65 || (w.sound ?? 0) >= 0.35);
    quiet = gap || active ? 0 : quiet + w.duration;
    let phase: Phase = gap ? 'gap' : active ? 'awake' : w.activity! < 0.08 && quiet >= 120_000 ? 'deep' : 'light';
    // A single quiet epoch after waking is kept awake; the next can become light.
    if (phase === 'light' && previous === 'awake' && quiet < 60_000) phase = 'awake';
    const last = result.at(-1);
    const sample: [number, number | null, number | null, number] = [w.duration, w.activity, w.sound, w.peaks];
    if (last && last.phase === phase && last.at + last.duration === w.at) { last.duration += w.duration; last.windows!.push(sample); }
    else result.push({ at: w.at, duration: w.duration, phase, windows: [sample] });
    previous = phase;
  }
  return result;
}
export function metrics(stages: Stage[], start: number, end: number) {
  const bed = Math.max(0, end - start) / 60_000;
  const sleep = stages.filter(s => s.phase === 'light' || s.phase === 'deep').reduce((n, s) => n + s.duration / 60_000, 0);
  const measured = stages.filter(s => s.phase !== 'gap').reduce((n, s) => n + s.duration / 60_000, 0);
  const first = stages.find(s => s.phase === 'light' || s.phase === 'deep');
  let sleeping = false, awakenings = 0;
  for (const s of stages) {
    if (s.phase === 'gap') sleeping = false;
    else if (s.phase === 'awake') { if (sleeping) awakenings++; sleeping = false; }
    else sleeping = true;
  }
  const efficiency = bed ? Math.min(100, sleep / bed * 100) : 0;
  const coverage = bed ? Math.min(1, measured / bed) : 0;
  // Deliberately simple, explained in the UI. With <80% coverage no quality is assigned.
  const quality = coverage < 0.8 || bed < 20 ? null : Math.round(Math.max(0, Math.min(100,
    60 * Math.min(sleep / 480, 1) + 40 * efficiency / 100 - Math.min(20, awakenings * 2))));
  return { bed, sleep, measured, coverage, efficiency, latency: first ? (first.at - start) / 60_000 : null, awakenings, quality };
}
export function shouldWake(stages: Stage[], at: number, now: number, windowMin: number): boolean {
  if (now >= at) return true;
  if (!windowMin || now < at - windowMin * 60_000) return false;
  let duration = 0, edge = now;
  for (const s of [...stages].reverse()) {
    if (Math.abs(edge - (s.at + s.duration)) > 1500 || !['light', 'awake'].includes(s.phase)) break;
    duration += s.duration; edge = s.at;
    if (duration >= 180_000) return true;
  }
  return false;
}
export function nextTime(time: string, from = new Date()): Date {
  const [h, m] = time.split(':').map(Number);
  if (!/^\d{2}:\d{2}$/.test(time) || h > 23 || m > 59) throw new Error('Välj en giltig väckningstid');
  const at = new Date(from); at.setHours(h, m, 0, 0);
  if (at <= from) at.setDate(at.getDate() + 1);
  return at;
}
const clockMinutes = (iso: string) => { const d = new Date(iso); return d.getHours() * 60 + d.getMinutes(); };
export function averageClock(values: number[]) {
  if (!values.length) return null;
  const angle = Math.atan2(values.reduce((n, x) => n + Math.sin(x / 1440 * 2 * Math.PI), 0), values.reduce((n, x) => n + Math.cos(x / 1440 * 2 * Math.PI), 0));
  return (Math.round(angle / (2 * Math.PI) * 1440) + 1440) % 1440;
}
export function historySummary(rows: SleepSession[]) {
  const complete = rows.filter(r => r.completed && metrics(r.stages, Date.parse(r.started_at), Date.parse(r.ended_at)).coverage >= 0.8);
  return { count: complete.length, sleep: complete.length ? complete.reduce((n, r) => n + r.sleep_min, 0) / complete.length : null,
    bedtime: averageClock(complete.map(r => clockMinutes(r.started_at))), wake: averageClock(complete.map(r => clockMinutes(r.ended_at))),
    associations: TAGS.flatMap(tag => {
      const yes = complete.filter(r => r.tags.includes(tag)), no = complete.filter(r => !r.tags.includes(tag));
      // Each group needs five distinct wake dates, rather than multiple naps on one day.
      if (new Set(yes.map(r => r.wake_date)).size < 5 || new Set(no.map(r => r.wake_date)).size < 5) return [];
      const avg = (rs: SleepSession[]) => rs.reduce((n, r) => n + r.sleep_min, 0) / rs.length;
      return [{ tag, delta: Math.round(avg(yes) - avg(no)), yes: yes.length, no: no.length }];
    }) };
}
export const durationText = (min: number) => { const rounded = Math.round(min); return `${Math.floor(rounded / 60)} h ${rounded % 60} min`; };
export const clockText = (at: number | string) => new Date(at).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' });
