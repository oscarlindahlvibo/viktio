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

const diary = vi.hoisted(() => ({ lte: vi.fn() }));
vi.mock('../supabase/client', () => ({ supabase: {
  from: () => ({ select: () => ({ eq: () => ({ gte: () => diary }) }) }),
} }));

import {
  DEFAULT_REMINDERS, mealNotificationHref, mealNotifications, refreshMealReminders, saveReminders, syncWeightReminderPause,
} from '../reminders';

let pending = new Set<number>();

beforeEach(() => {
  vi.clearAllMocks();
  pending = new Set();
  diary.lte.mockResolvedValue({ data: [], count: 0, error: null });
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
    expect([...pending].some((id) => id >= 1000)).toBe(true);
    await syncWeightReminderPause(user, false);
    await syncWeightReminderPause(user, false);
    expect(plugin.schedule).toHaveBeenCalledTimes(3);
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


describe('måltidspåminnelser', () => {
  const now = new Date(2026, 11, 16, 9);
  const settings = DEFAULT_REMINDERS.map((reminder) => reminder.meal === 'snack'
    ? { ...reminder, enabled: true, hour: 14, minute: 25 } : reminder);

  it('hoppar över förfluten tid och loggad måltid men behåller de övriga tillfällena samma dag', () => {
    const batch = mealNotifications(settings, [
      { logged_at: '2026-12-16', meal_type: 'lunch' },
      { logged_at: '2026-12-16', meal_type: 'lunch' },
    ], now, 'ägaren');
    expect(batch).toHaveLength(26);
    expect(batch.filter(({ schedule }) => schedule?.at?.getDate() === 16)).toEqual([
      expect.objectContaining({ extra: { meal: 'dinner', userId: 'ägaren' } }),
      expect.objectContaining({ extra: { meal: 'snack', userId: 'ägaren' },
        schedule: { at: new Date(2026, 11, 16, 14, 25), allowWhileIdle: true } }),
    ]);
    expect(new Set(batch.map(({ id }) => id)).size).toBe(batch.length);
  });

  it('öppnar matsöket med dagens lokala datum och rätt måltid, endast för rätt konto', () => {
    expect(mealNotificationHref({ meal: 'snack', userId: 'ägaren' }, 'ägaren', now))
      .toBe('/app/mat/sok?date=2026-12-16&meal=snack');
    expect(mealNotificationHref({ meal: 'snack', userId: 'annan' }, 'ägaren', now)).toBeNull();
    expect(mealNotificationHref({ meal: 'toString', userId: 'ägaren' }, 'ägaren', now)).toBeNull();
  });

  it('avbokar endast träffad måltid när dagboken ändras och återskapar den efter borttagning', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 16, 7));
    try {
      await saveReminders(settings, 'måltidskonto', false);
      const meal = mealNotifications(settings, [], new Date(), 'måltidskonto').find((entry) => entry.extra.meal === 'lunch')!;
      diary.lte.mockResolvedValue({ data: [{ logged_at: '2026-12-16', meal_type: 'lunch' }], count: 1, error: null });
      await refreshMealReminders('måltidskonto');
      expect(pending.has(meal.id)).toBe(false);
      expect(pending.has(106)).toBe(true);

      diary.lte.mockResolvedValue({ data: [], count: 0, error: null });
      await refreshMealReminders('måltidskonto');
      expect(pending.has(meal.id)).toBe(true);
      await refreshMealReminders(null);
      expect(pending.has(meal.id)).toBe(false);
      expect(pending.has(106)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
