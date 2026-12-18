import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Alarm } from './contract';
import { nextRingTime, notificationTimes, snoozeTime } from './schedule';
import { alarmRecord, nextOccurrence } from './storage';
import { planNotifications } from './notification-plan';

const alarm: Alarm = {
  id: 'morgon', label: '', time: '07:00', days: [1, 3], enabled: true, mission: { kind: 'none' },
  sound: 'daggry', smartWindowMin: 20, snoozeMin: 5, rampSec: 30,
};

const originalZone = process.env.TZ;
beforeAll(() => { process.env.TZ = 'Europe/Stockholm'; });
afterAll(() => {
  if (originalZone === undefined) delete process.env.TZ;
  else process.env.TZ = originalZone;
});

describe('lokal ringtid', () => {
  it('respects selected weekdays and a consumed occurrence', () => {
    const monday = new Date('2026-12-21T07:00:00+01:00');
    expect(nextRingTime(alarm, monday)).toEqual(monday);
    expect(nextRingTime(alarm, monday, monday.getTime())).toEqual(new Date('2026-12-23T07:00:00+01:00'));
    expect(nextRingTime({ ...alarm, enabled: false }, monday)).toBeNull();
    expect(nextRingTime({ ...alarm, time: '24:00' }, monday)).toBeNull();
  });

  it('crosses midnight and the week boundary', () => {
    const sunday = new Date('2026-12-20T23:59:59+01:00');
    expect(nextRingTime({ ...alarm, time: '00:00' }, sunday)).toEqual(new Date('2026-12-21T00:00:00+01:00'));
  });

  it('fixes a one-off to the chosen occurrence and never rolls it over', () => {
    const now = new Date('2026-12-18T07:01:00+01:00');
    const row = alarmRecord({ ...alarm, days: [] }, now.getTime());
    const at = new Date('2026-12-19T07:00:00+01:00').getTime();
    expect(nextOccurrence(row, now.getTime())).toMatchObject({ at, reason: 'scheduled' });
    expect(nextOccurrence(row, at + 1)).toBeNull();
  });

  it('chooses 03:30 for a missing 02:30 when DST begins', () => {
    const now = new Date('2026-03-28T15:00:00+01:00');
    expect(now.getTimezoneOffset()).toBe(-60);
    expect(nextRingTime({ ...alarm, days: [0], time: '02:30' }, now))
      .toEqual(new Date('2026-03-29T03:30:00+02:00'));
  });

  it('chooses the first repeated wall time and then skips to next Sunday', () => {
    const first = new Date('2026-10-25T02:30:00+02:00');
    const sunday = { ...alarm, days: [0], time: '02:30' };
    expect(nextRingTime(sunday, new Date('2026-10-24T12:00:00+02:00'))).toEqual(first);
    expect(nextRingTime(sunday, new Date(first.getTime() + 1))).toEqual(new Date('2026-11-01T02:30:00+01:00'));
  });
});

describe('snooze och notiskedja', () => {
  it('uses elapsed minutes across DST and respects disabled snooze', () => {
    const now = new Date('2026-03-29T01:57:00+01:00');
    expect(snoozeTime(5, now)).toEqual(new Date('2026-03-29T03:02:00+02:00'));
    expect(snoozeTime(0, now)).toBeNull();
  });

  it('schedules the first alert and ten retries, then replaces them on snooze', () => {
    const now = Date.parse('2026-12-21T06:55:00+01:00');
    const row = alarmRecord({ ...alarm, days: [] }, now);
    const plan = planNotifications({ rows: [row] }, now, 48);
    expect(plan.map(({ notice }) => notice.fireAt)).toEqual(notificationTimes(row.onceAt!));
    expect(plan).toHaveLength(11);
    const snoozeAt = row.onceAt! + 5 * 60_000;
    const snoozed = planNotifications({ rows: [{ ...row, snoozeAt }] }, now, 48);
    expect(snoozed.map(({ notice }) => notice.reason)).toEqual(Array(11).fill('snooze'));
    expect(snoozed.map(({ notice }) => notice.fireAt)).toEqual(notificationTimes(snoozeAt));
    expect(planNotifications({ rows: [] }, now, 48)).toEqual([]);
  });

  it('gives each alarm a first notification before assigning retries within the budget', () => {
    const now = Date.parse('2026-12-21T06:00:00+01:00');
    const first = alarmRecord(alarm, now);
    const second = alarmRecord({ ...alarm, id: 'senare', time: '08:00' }, now);
    const plan = planNotifications({ rows: [first, second] }, now, 3);
    expect(plan.map(({ notice }) => notice.id)).toEqual(['morgon', 'senare', 'morgon']);
    expect(planNotifications({ rows: [first] }, now, 0)).toEqual([]);
  });
});
