import { Capacitor, registerPlugin } from '@capacitor/core';
import type { Alarm, RingReason } from './contract';
import { nextRingTime } from './schedule';

type PreferencesBackend = {
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
};

export const ALARM_STORAGE_KEY = 'viktio.alarms.v1';

function preferences() {
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Preferences')) {
    return registerPlugin<PreferencesBackend>('Preferences');
  }
  return null;
}

export type AlarmRecord = {
  alarm: Alarm;
  version: string;
  savedAt: number;
  lastAt?: number;
  onceAt?: number;
  snoozeAt?: number;
};

export type RingOccurrence = {
  id: string;
  version: string;
  at: number;
  reason: RingReason;
};

export type ActiveAlarm = RingOccurrence & { alarm: Alarm; startedAt: number };

export type AlarmState = {
  rows: AlarmRecord[];
  active?: ActiveAlarm;
};

export async function loadAlarmState(): Promise<AlarmState> {
  const backend = preferences();
  const raw = backend
    ? (await backend.get({ key: ALARM_STORAGE_KEY })).value
    : localStorage.getItem(ALARM_STORAGE_KEY);
  if (!raw) return { rows: [] };
  const state = JSON.parse(raw) as AlarmState;
  if (!Array.isArray(state.rows)) throw new Error('Ogiltig larmlagring');
  return state;
}

export async function storeAlarmState(state: AlarmState) {
  const backend = preferences();
  const value = JSON.stringify(state);
  if (backend) await backend.set({ key: ALARM_STORAGE_KEY, value });
  else localStorage.setItem(ALARM_STORAGE_KEY, value);
}

export function alarmRecord(alarm: Alarm, now: number): AlarmRecord {
  return {
    alarm,
    version: crypto.randomUUID(),
    savedAt: now,
    onceAt: alarm.days.length ? undefined : nextRingTime(alarm, new Date(now))?.getTime(),
  };
}

export function nextOccurrence(row: AlarmRecord, from: number): RingOccurrence | null {
  if (!row.alarm.enabled) return null;
  let at: number | undefined;
  if (row.snoozeAt !== undefined) at = row.snoozeAt;
  else if (!row.alarm.days.length) at = row.onceAt;
  else at = nextRingTime(row.alarm, new Date(Math.max(from, row.savedAt)), row.lastAt)?.getTime();
  if (at === undefined || at < from) return null;
  return { id: row.alarm.id, version: row.version, at, reason: row.snoozeAt === undefined ? 'scheduled' : 'snooze' };
}

export function sameOccurrence(a: RingOccurrence, b: RingOccurrence) {
  return a.id === b.id && a.version === b.version && a.at === b.at && a.reason === b.reason;
}
