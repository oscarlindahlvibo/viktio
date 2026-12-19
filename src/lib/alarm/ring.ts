import type { Alarm, RingReason } from './contract';
import { type AlarmNotice } from './notification-plan';
import { reconcileAlarmNotifications } from './notifications';
import { MINUTE, RING_GRACE, nextRingTime, snoozeTime } from './schedule';
import {
  alarmRecord, loadAlarmState, nextOccurrence, sameOccurrence, storeAlarmState,
  type AlarmState, type RingOccurrence,
} from './storage';

let snapshot: AlarmState | null = null;
let problem: string | null = null;
let operations = Promise.resolve();
let notificationWork = Promise.resolve();
const listeners = new Set<() => void>();

export function subscribeToAlarms(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export const alarmSnapshot = () => snapshot;
export const alarmProblem = () => problem;

function publish() {
  for (const listener of listeners) listener();
}

function setProblem(value: string | null) {
  if (problem === value) return;
  problem = value;
  publish();
}

function inOrder<T>(operation: () => Promise<T>) {
  const result = operations.then(operation);
  operations = result.then(() => undefined, () => undefined);
  return result;
}

export function refreshAlarmNotifications() {
  notificationWork = notificationWork.then(async () => {
    try {
      if (snapshot) await reconcileAlarmNotifications(snapshot);
      setProblem(null);
    } catch {
      setProblem('Larmnotiserna kunde inte uppdateras. Öppna väckarklockan och försök igen.');
    }
  });
  return notificationWork;
}

async function currentState() {
  if (!snapshot) {
    snapshot = await loadAlarmState();
    publish();
  }
  return snapshot;
}

export function reloadAlarms() {
  return inOrder(async () => {
    snapshot = await loadAlarmState();
    publish();
  });
}

async function commit(state: AlarmState) {
  await storeAlarmState(state);
  snapshot = state;
  publish();
  void refreshAlarmNotifications();
}

export function saveAlarm(alarm: Alarm) {
  return inOrder(async () => {
    const state = await currentState();
    if (state.active?.id === alarm.id) throw new Error('Larmet ringer redan.');
    const record = alarmRecord(alarm, Date.now());
    if (alarm.enabled && !alarm.days.length && record.onceAt === undefined) throw new Error('Ogiltig larmtid.');
    const rows = state.rows.some((row) => row.alarm.id === alarm.id)
      ? state.rows.map((row) => row.alarm.id === alarm.id ? record : row)
      : [...state.rows, record];
    await commit({ ...state, rows });
  });
}

export function removeAlarm(id: string) {
  return inOrder(async () => {
    const state = await currentState();
    if (state.active?.id === id) throw new Error('Larmet ringer redan.');
    await commit({ ...state, rows: state.rows.filter((row) => row.alarm.id !== id) });
  });
}

function earliest(state: AlarmState, from: number) {
  let next: { alarm: Alarm; occurrence: RingOccurrence } | null = null;
  for (const row of state.rows) {
    if (state.active?.id === row.alarm.id) continue;
    const occurrence = nextOccurrence(row, from);
    if (occurrence && (!next || occurrence.at < next.occurrence.at)) next = { alarm: row.alarm, occurrence };
  }
  return next;
}

/** The next enabled alarm and when it fires, or null. */
export function nextAlarm(from: Date = new Date()): Promise<{ alarm: Alarm; at: Date } | null> {
  return inOrder(async () => {
    const next = earliest(await currentState(), from.getTime());
    return next && { alarm: next.alarm, at: new Date(next.occurrence.at) };
  });
}

async function start(state: AlarmState, occurrence: RingOccurrence, alarm: Alarm, now: number) {
  if (!state.active) await commit({ ...state, active: { ...occurrence, alarm, startedAt: now } });
}

/** Starts a stored occurrence now. Smart wake consumes the same occurrence as its fallback time. */
export function ringNow(alarm: Alarm, reason: RingReason): Promise<void> {
  return inOrder(async () => {
    const state = await currentState();
    const row = state.rows.find((entry) => entry.alarm.id === alarm.id);
    if (state.active) return;
    const now = Date.now();
    // Night mode can supply a one-time wake-up without creating a list entry.
    const occurrence = row ? nextOccurrence(row, now - RING_GRACE) : transientOccurrence(alarm, now);
    const settings = row?.alarm ?? alarm;
    if (!occurrence) return;
    if (reason === 'smart') {
      if (occurrence.reason !== 'scheduled' || !settings.smartWindowMin
        || occurrence.at <= now || occurrence.at - now > settings.smartWindowMin * MINUTE) return;
    } else if (occurrence.reason !== reason || occurrence.at > now) return;
    await start(state, { ...occurrence, reason }, settings, now);
  });
}

function transientOccurrence(alarm: Alarm, now: number): RingOccurrence | null {
  if (alarm.id !== 'sleep-night' || alarm.days.length || alarm.snoozeMin) return null;
  const at = nextRingTime(alarm, new Date(now - RING_GRACE))?.getTime();
  return at === undefined ? null : { id: alarm.id, version: crypto.randomUUID(), at, reason: 'scheduled' };
}

export function openAlarmNotice(notice: AlarmNotice) {
  return inOrder(async () => {
    const state = await currentState();
    if (state.active || notice.reason === 'smart') return;
    const row = state.rows.find(({ alarm }) => alarm.id === notice.id);
    const now = Date.now();
    const next = row && nextOccurrence(row, now - RING_GRACE);
    if (row && next && next.at <= now && sameOccurrence(next, notice)) await start(state, next, row.alarm, now);
  });
}

export function checkAlarmClock() {
  return inOrder(async () => {
    const state = await currentState();
    if (state.active) return;
    const now = Date.now();
    const next = earliest(state, now - RING_GRACE);
    if (next && next.occurrence.at <= now) {
      await start(state, next.occurrence, next.alarm, now);
      return;
    }
    const rows = state.rows.map((row) => {
      const at = row.snoozeAt ?? row.onceAt;
      if (!row.alarm.enabled || at === undefined || at >= now - RING_GRACE) return row;
      return {
        ...row,
        snoozeAt: undefined,
        alarm: row.alarm.days.length ? row.alarm : { ...row.alarm, enabled: false },
      };
    });
    if (rows.some((row, index) => row !== state.rows[index])) await commit({ ...state, rows });
  });
}

export function finishAlarm(occurrence: RingOccurrence, action: 'complete' | 'snooze') {
  return inOrder(async () => {
    const state = await currentState();
    if (!state.active || !sameOccurrence(occurrence, state.active)) return null;
    const row = state.rows.find(({ alarm }) => alarm.id === occurrence.id);
    if (!row) {
      if (action !== 'complete') return null;
      await commit({ rows: state.rows });
      return { snooze: null };
    }
    const snooze = action === 'snooze' ? snoozeTime(row.alarm.snoozeMin, new Date()) : null;
    if (action === 'snooze' && !snooze) return null;
    const updated = {
      ...row,
      lastAt: Math.max(row.lastAt ?? -Infinity, occurrence.at),
      snoozeAt: snooze?.getTime(),
      alarm: snooze || row.alarm.days.length ? row.alarm : { ...row.alarm, enabled: false },
    };
    await commit({ rows: state.rows.map((entry) => entry === row ? updated : entry) });
    return { snooze };
  });
}

/** A system alarm without a mission was stopped from the lock screen: that occurrence is done. */
export function acknowledgeStopped(id: string, stoppedAt: number) {
  return inOrder(async () => {
    const state = await currentState();
    const row = state.rows.find(({ alarm }) => alarm.id === id);
    if (!row) return;
    const occurrence = nextOccurrence(row, stoppedAt - RING_GRACE);
    if (!occurrence || occurrence.at > stoppedAt + MINUTE) return;
    const updated = {
      ...row,
      lastAt: Math.max(row.lastAt ?? -Infinity, occurrence.at),
      snoozeAt: undefined,
      alarm: row.alarm.days.length ? row.alarm : { ...row.alarm, enabled: false },
    };
    const active = state.active?.id === id ? undefined : state.active;
    await commit({ rows: state.rows.map((entry) => entry === row ? updated : entry), ...(active ? { active } : {}) });
  });
}
