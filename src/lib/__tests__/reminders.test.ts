import { beforeEach, describe, expect, it, vi } from 'vitest';

const plugin = vi.hoisted(() => ({
  cancel: vi.fn(),
  getPending: vi.fn(),
  checkPermissions: vi.fn(),
  requestPermissions: vi.fn(),
  schedule: vi.fn(),
}));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: plugin, Weekday: { Monday: 2 } }));

import { DEFAULT_REMINDERS, saveReminders, syncWeightReminderPause } from '../reminders';

let pending = new Set<number>();

beforeEach(() => {
  vi.clearAllMocks();
  pending = new Set();
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  plugin.getPending.mockImplementation(async () => ({ notifications: [...pending].map((id) => ({ id })) }));
  plugin.cancel.mockImplementation(async ({ notifications }) => notifications.forEach(({ id }: { id: number }) => pending.delete(id)));
  plugin.schedule.mockImplementation(async ({ notifications }) => notifications.forEach(({ id }: { id: number }) => pending.add(id)));
  plugin.requestPermissions.mockResolvedValue({ display: 'granted' });
  plugin.checkPermissions.mockResolvedValue({ display: 'granted' });
});

describe('vägningspåminnelser i pausläge', () => {
  it('cancels the existing weighing notification and restores its chosen time once on resume', async () => {
    const user = 'scheduled';
    const settings = DEFAULT_REMINDERS.map((r) => r.id === 106 ? { ...r, hour: 9, minute: 45 } : r);
    await saveReminders(settings, user, false);
    await syncWeightReminderPause(user, true);
    await syncWeightReminderPause(user, true);
    expect(pending.has(106)).toBe(false);
    expect(pending.has(101)).toBe(true);
    await syncWeightReminderPause(user, false);
    await syncWeightReminderPause(user, false);
    expect(plugin.schedule).toHaveBeenCalledTimes(2);
    expect(plugin.schedule).toHaveBeenLastCalledWith({
      notifications: [expect.objectContaining({ id: 106, schedule: { on: { hour: 9, minute: 45, weekday: 2 }, allowWhileIdle: true } })],
    });
    expect(pending.has(106)).toBe(true);
    expect(plugin.requestPermissions).toHaveBeenCalledTimes(1);
  });

  it('does not activate defaults when there was no pending weighing notification', async () => {
    await syncWeightReminderPause('no-schedule', true);
    await syncWeightReminderPause('no-schedule', false);
    expect(plugin.schedule).not.toHaveBeenCalled();
  });

  it('keeps the restore pending if permission is unavailable and cancels without asking permission', async () => {
    plugin.checkPermissions.mockResolvedValueOnce({ display: 'denied' });
    pending.add(106);
    await syncWeightReminderPause('retry', true);
    expect(pending.has(106)).toBe(false);
    await syncWeightReminderPause('retry', false);
    expect(plugin.schedule).not.toHaveBeenCalled();
    expect(plugin.requestPermissions).not.toHaveBeenCalled();
    await syncWeightReminderPause('retry', false);
    expect(pending.has(106)).toBe(true);
  });

  it('does not replace a disabled weighing reminder when settings change during pause', async () => {
    pending.add(106);
    await syncWeightReminderPause('disabled', true);
    await saveReminders(DEFAULT_REMINDERS.map((r) => r.id === 106 ? { ...r, enabled: false } : r), 'disabled', true);
    await syncWeightReminderPause('disabled', false);
    expect(pending.has(106)).toBe(false);
  });
});
