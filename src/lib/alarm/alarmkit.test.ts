import { describe, expect, it, vi } from 'vitest';
vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => 'ios', isPluginAvailable: () => false },
  registerPlugin: () => ({}),
}));
import { nativeAlarmPlan, nativeSound } from './alarmkit';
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
      key: 'a:v1:klang.wav:weekly', alarmId: 'a', title: 'Väckarklocka', sound: 'klang.wav', mission: true,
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
      [`a:v1:klang.wav:snooze:${now + 9 * 60_000}`, now + 9 * 60_000], ['a:v1:klang.wav:weekly', undefined], ['b:v2:tyst.wav:once', now + 3_600_000],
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

describe('nativeSound', () => {
  it('uses the tone with built-in volume increase when the alarm ramps up', () => {
    expect(nativeSound({ sound: 'klang', rampSec: 30, output: 'both' })).toBe('klang-ramp30.caf');
    expect(nativeSound({ sound: 'daggry', rampSec: 60, output: 'sound' })).toBe('daggry-ramp60.caf');
    expect(nativeSound({ sound: 'klang', rampSec: 0, output: 'both' })).toBe('klang.wav');
    expect(nativeSound({ sound: 'klang', rampSec: 30, output: 'vibration' })).toBe('tyst.wav');
  });
});
