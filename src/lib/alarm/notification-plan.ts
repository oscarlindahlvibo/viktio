import { MINUTE, RING_GRACE, notificationTimes } from './schedule';
import { nextOccurrence, type AlarmState, type RingOccurrence } from './storage';
import type { Alarm } from './contract';

export type AlarmNotice = RingOccurrence & {
  source: 'viktio-alarm';
  fireAt: number;
  exact?: boolean;
};

export function readAlarmNotice(value: unknown): AlarmNotice | null {
  if (!value || typeof value !== 'object') return null;
  const notice = value as AlarmNotice;
  if (notice.source !== 'viktio-alarm' || typeof notice.id !== 'string' || typeof notice.version !== 'string'
    || !Number.isFinite(notice.at) || !Number.isFinite(notice.fireAt)
    || !['scheduled', 'snooze', 'smart'].includes(notice.reason)) return null;
  return notice;
}

export function noticeKey({ id, version, at, reason, fireAt, exact }: AlarmNotice) {
  return JSON.stringify([id, version, at, reason, fireAt, exact]);
}

export function planNotifications(state: AlarmState, now: number, limit: number) {
  type Event = { alarm: Alarm; occurrence: RingOccurrence; start: number };
  const first: Event[] = [];
  const later: Event[] = [];
  if (state.active) {
    const occurrence = state.active;
    first.push({
      alarm: occurrence.alarm, occurrence,
      start: occurrence.reason === 'smart' ? occurrence.startedAt : occurrence.at,
    });
  }
  for (const row of state.rows) {
    const active = state.active?.id === row.alarm.id ? state.active : undefined;
    const next = active ?? nextOccurrence(row, now - RING_GRACE);
    if (!next) continue;
    if (!active) first.push({ alarm: row.alarm, occurrence: next, start: next.at });
    if (!row.alarm.days.length) continue;
    const recurring = { ...row, snoozeAt: undefined };
    let following = nextOccurrence(recurring, Math.max(next.at + 1, now));
    while (following && following.at <= now + 14 * 24 * 60 * MINUTE) {
      later.push({ alarm: row.alarm, occurrence: following, start: following.at });
      following = nextOccurrence(recurring, following.at + 1);
    }
  }

  first.sort((a, b) => a.start - b.start);
  later.sort((a, b) => a.start - b.start);
  const plan: { alarm: Alarm; notice: AlarmNotice }[] = [];
  function add(event: Event, fireAt: number) {
    if (fireAt <= now || plan.length >= limit) return;
    const { id, version, at, reason } = event.occurrence;
    plan.push({ alarm: event.alarm, notice: { source: 'viktio-alarm', id, version, at, reason, fireAt } });
  }
  for (const event of first) add(event, event.start);
  for (const event of first) {
    for (const at of notificationTimes(event.start).slice(1)) add(event, at);
  }
  for (const event of later) add(event, event.start);
  for (const event of later) {
    for (const at of notificationTimes(event.start).slice(1)) add(event, at);
    if (plan.length >= limit) break;
  }
  return plan;
}
