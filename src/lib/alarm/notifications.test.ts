import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LocalNotificationSchema } from '@capacitor/local-notifications';
import { type Alarm } from './contract';
import { alarmRecord } from './storage';

const native = vi.hoisted(() => ({
  platform: 'android',
  exact: 'granted',
  pending: [] as LocalNotificationSchema[],
  delivered: [] as { id: number; group?: string }[],
  cancel: vi.fn(),
  remove: vi.fn(),
  schedule: vi.fn(),
  channel: vi.fn(),
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => native.platform, isPluginAvailable: () => false },
  registerPlugin: () => ({}),
}));
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    getPending: async () => ({ notifications: native.pending }),
    getDeliveredNotifications: async () => ({ notifications: native.delivered }),
    checkPermissions: async () => ({ display: 'granted' }),
    checkExactNotificationSetting: async () => ({ exact_alarm: native.exact }),
    cancel: native.cancel,
    removeDeliveredNotifications: native.remove,
    schedule: native.schedule,
    createChannel: native.channel,
  },
}));

import { reconcileAlarmNotifications } from './notifications';

const alarm: Alarm = {
  id: 'morgon', label: 'Morgon', time: '07:00', days: [], enabled: true, mission: { kind: 'none' },
  sound: 'daggry', smartWindowMin: 0, snoozeMin: 5, rampSec: 30,
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 21, 6, 55));
  vi.clearAllMocks();
  native.platform = 'android';
  native.exact = 'granted';
  native.pending = [];
  native.delivered = [];
});
afterEach(() => vi.useRealTimers());

describe('lokala larmnotiser', () => {
  it('creates a sounding high-importance channel and does not recreate matching notifications', async () => {
    const state = { rows: [alarmRecord(alarm, Date.now())] };
    await reconcileAlarmNotifications(state);
    expect(native.channel).toHaveBeenCalledWith(expect.objectContaining({ importance: 4, sound: 'daggry.wav' }));
    native.pending = native.schedule.mock.calls[0][0].notifications;
    expect(native.pending).toHaveLength(11);
    expect(new Set(native.pending.map(({ id }) => id)).size).toBe(11);
    expect(native.pending[0]).toMatchObject({
      channelId: 'viktio-alarm-daggry-both-v1',
      schedule: { at: new Date(2026, 11, 21, 7), allowWhileIdle: true },
      extra: { id: 'morgon', source: 'viktio-alarm', exact: true },
    });
    await reconcileAlarmNotifications(state);
    expect(native.schedule).toHaveBeenCalledTimes(1);
    expect(native.cancel).not.toHaveBeenCalled();
  });

  it('uses a silent, vibrating channel for vibration-only alarms', async () => {
    await reconcileAlarmNotifications({ rows: [alarmRecord({ ...alarm, output: 'vibration' }, Date.now())] });
    const channel = native.channel.mock.calls.at(-1)![0];
    expect(channel).toMatchObject({ id: 'viktio-alarm-vibration-v1', vibration: true });
    expect(channel.sound).toBeUndefined();
    expect(native.schedule.mock.calls.at(-1)![0].notifications[0]).toMatchObject({ sound: 'tyst.wav', channelId: 'viktio-alarm-vibration-v1' });
  });

  it('cancels the completed chain and removes delivered alarm cards without touching other notifications', async () => {
    const row = alarmRecord(alarm, Date.now());
    await reconcileAlarmNotifications({ rows: [row] });
    const [alreadyDelivered, ...pending] = native.schedule.mock.calls[0][0].notifications;
    const other = { id: 101, title: 'Frukost', body: 'Påminnelse' };
    native.pending = [other, ...pending];
    native.delivered = [other, { id: alreadyDelivered.id, group: alreadyDelivered.group }];
    await reconcileAlarmNotifications({ rows: [{ ...row, alarm: { ...alarm, enabled: false } }] });
    expect(native.cancel).toHaveBeenCalledWith({ notifications: pending });
    expect(native.remove).toHaveBeenCalledWith({ notifications: [native.delivered[1]] });
  });

  it('replaces notifications that were scheduled while exact alarms were denied', async () => {
    native.exact = 'denied';
    const state = { rows: [alarmRecord(alarm, Date.now())] };
    await reconcileAlarmNotifications(state);
    native.pending = native.schedule.mock.calls[0][0].notifications;
    native.exact = 'granted';
    await reconcileAlarmNotifications(state);
    expect(native.cancel).toHaveBeenCalledWith({ notifications: native.pending });
    expect(native.schedule.mock.calls[1][0].notifications[0].extra.exact).toBe(true);
  });

  it('respects iOS budget and passes a bundle sound without using Android channels', async () => {
    native.platform = 'ios';
    native.pending = Array.from({ length: 60 }, (_, id) => ({ id, title: 'Påminnelse', body: '' }));
    await reconcileAlarmNotifications({ rows: [alarmRecord(alarm, Date.now())] });
    expect(native.channel).not.toHaveBeenCalled();
    const planned = native.schedule.mock.calls[0][0].notifications;
    expect(planned).toHaveLength(4);
    expect(planned[0].sound).toBe('daggry.wav');
    expect(planned[0].channelId).toBeUndefined();
  });
});
