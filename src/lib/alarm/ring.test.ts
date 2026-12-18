import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import type { Alarm } from './contract';
import { type AlarmState } from './storage';

const storage = vi.hoisted(() => ({ value: { rows: [] } as AlarmState }));
vi.mock('./storage', async (importOriginal) => ({
  ...await importOriginal<typeof import('./storage')>(),
  loadAlarmState: async () => storage.value,
  storeAlarmState: async (value: AlarmState) => { storage.value = value; },
}));
vi.mock('./notifications', () => ({ reconcileAlarmNotifications: vi.fn() }));

import { openAlarmNotice, checkAlarmClock, finishAlarm, nextAlarm, reloadAlarms, ringNow, saveAlarm } from './ring';

const alarm: Alarm = {
  id: 'alarm', label: 'Morgon', time: '07:00', days: [], enabled: true, smartWindowMin: 20,
  sound: 'klang', snoozeMin: 5, rampSec: 30, mission: { kind: 'math', difficulty: 1, count: 3 },
};

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 21, 6, 20));
  storage.value = { rows: [] };
  await reloadAlarms();
});
afterEach(() => vi.useRealTimers());

describe('larmets livscykel', () => {
  it('starts on time, restores the active occurrence and turns off a completed one-off', async () => {
    await saveAlarm(alarm);
    const next = await nextAlarm();
    expect(next?.at).toEqual(new Date(2026, 11, 21, 7));
    vi.setSystemTime(next!.at);
    await checkAlarmClock();
    await reloadAlarms();
    const active = storage.value.active!;
    expect(active).toMatchObject({ id: alarm.id, reason: 'scheduled', alarm: { mission: alarm.mission } });
    expect(await finishAlarm(active, 'complete')).toEqual({ snooze: null });
    expect(storage.value.active).toBeUndefined();
    expect(storage.value.rows[0].alarm.enabled).toBe(false);
    expect(await nextAlarm()).toBeNull();
  });

  it('consumes the original smart occurrence even if snooze rings before the fallback time', async () => {
    const repeating = { ...alarm, days: [1] };
    await saveAlarm(repeating);
    await ringNow(repeating, 'smart'); // 40 minutes early
    expect(storage.value.active).toBeUndefined();
    vi.setSystemTime(new Date(2026, 11, 21, 6, 42));
    await ringNow(repeating, 'smart');
    const initial = storage.value.active!;
    expect(initial.reason).toBe('smart');
    const result = await finishAlarm(initial, 'snooze');
    expect(result?.snooze).toEqual(new Date(2026, 11, 21, 6, 47));
    vi.setSystemTime(result!.snooze!);
    await checkAlarmClock();
    expect(storage.value.active?.reason).toBe('snooze');
    expect(await finishAlarm(initial, 'complete')).toBeNull();
    await finishAlarm(storage.value.active!, 'complete');
    vi.setSystemTime(new Date(2026, 11, 21, 7));
    await checkAlarmClock();
    expect(storage.value.active).toBeUndefined();
    expect((await nextAlarm())?.at).toEqual(new Date(2026, 11, 28, 7));
  });

  it('ignores a stale notification after editing and accepts the current occurrence', async () => {
    await saveAlarm(alarm);
    const previous = storage.value.rows[0].version;
    await saveAlarm({ ...alarm, label: 'Ny etikett' });
    const at = (await nextAlarm())!.at.getTime();
    vi.setSystemTime(at);
    const notice = { source: 'viktio-alarm', id: alarm.id, version: previous, at, fireAt: at, reason: 'scheduled' } as const;
    await openAlarmNotice(notice);
    expect(storage.value.active).toBeUndefined();
    await openAlarmNotice({ ...notice, version: storage.value.rows[0].version });
    expect(storage.value.active?.alarm.label).toBe('Ny etikett');
  });

  it('starts a custom night-mode alarm without adding a list entry', async () => {
    const custom = { ...alarm, id: 'sleep-night', mission: { kind: 'none' } as const, snoozeMin: 0 as const };
    vi.setSystemTime(new Date(2026, 11, 21, 6, 50));
    await ringNow(custom, 'smart');
    expect(storage.value.active?.alarm).toEqual(custom);
    expect(storage.value.rows).toEqual([]);
    await finishAlarm(storage.value.active!, 'complete');
    expect(storage.value.active).toBeUndefined();
  });

  it('does not rearm an expired one-off when reopening the app', async () => {
    await saveAlarm(alarm);
    vi.setSystemTime(new Date(2026, 11, 21, 9));
    await checkAlarmClock();
    expect(storage.value.active).toBeUndefined();
    expect(storage.value.rows[0].alarm.enabled).toBe(false);
    expect(await nextAlarm()).toBeNull();
  });
});
