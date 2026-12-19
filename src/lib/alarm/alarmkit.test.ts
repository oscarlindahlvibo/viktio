import { describe, expect, it, vi } from 'vitest';
vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => 'ios', isPluginAvailable: () => false },
  registerPlugin: () => ({}),
}));
import { nativeAlarmPlan } from './alarmkit';
import type { Alarm } from './contract';
import type { AlarmState } from './storage';

const base: Alarm = {
  id: 'a', label: '', time: '06:45', days: [1, 2, 3, 4, 5], enabled: true, smartWindowMin: 0,
  mission: { kind: 'none' }, sound: 'klang', snoozeMin: 9, rampSec: 0, output: 'both',
};
const now = Date.UTC(2026, 11, 19, 8);

describe('nativeAlarmPlan', () => {
  it('mirrors a weekly alarm with time, days, sound and mission', () => {
    const state: AlarmState = { rows: [{ alarm: { ...base, mission: { kind: 'math', difficulty: 1, count: 3 } }, version: 'v1', savedAt: now }] };
    expect(nativeAlarmPlan(state, now)).toEqual([{
      key: 'a:v1:weekly', alarmId: 'a', title: 'Väckarklocka', sound: 'klang.wav', mission: true,
      hour: 6, minute: 45, weekdays: [1, 2, 3, 4, 5],
    }]);
  });

  it('adds a pending snooze and uses absolute time for one-off alarms', () => {
    const once = { ...base, id: 'b', days: [], output: 'vibration' as const };
    const state: AlarmState = { rows: [
      { alarm: base, version: 'v1', savedAt: now, snoozeAt: now + 9 * 60_000 },
      { alarm: once, version: 'v2', savedAt: now, onceAt: now + 3_600_000 },
    ] };
    const plan = nativeAlarmPlan(state, now);
    expect(plan.map(({ key, at }) => [key, at])).toEqual([
      [`a:v1:snooze:${now + 9 * 60_000}`, now + 9 * 60_000], ['a:v1:weekly', undefined], ['b:v2:once', now + 3_600_000],
    ]);
    expect(plan[2].sound).toBe('tyst.wav');
  });

  it('leaves out disabled, past and currently ringing alarms', () => {
    const state: AlarmState = {
      rows: [
        { alarm: { ...base, enabled: false }, version: 'v1', savedAt: now },
        { alarm: { ...base, id: 'c', days: [] }, version: 'v3', savedAt: now, onceAt: now - 1 },
        { alarm: { ...base, id: 'd' }, version: 'v4', savedAt: now },
      ],
      active: { id: 'd', version: 'v4', at: now, reason: 'scheduled', alarm: { ...base, id: 'd' }, startedAt: now },
    };
    expect(nativeAlarmPlan(state, now)).toEqual([]);
  });
});
