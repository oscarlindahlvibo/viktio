import { Capacitor } from '@capacitor/core';
import { LocalNotifications, Weekday, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { shiftLocalDate, toLocalDate } from './dates';
import { MEALS, withLogContext } from './log-context';
import { supabase } from './supabase/client';
import type { MealType } from './types';

export interface Reminder {
  id: number;
  label: string;
  title: string;
  body: string;
  hour: number;
  minute: number;
  weekday?: Weekday;
  meal?: MealType;
  enabled: boolean;
}

const STORAGE_KEY = 'viktio.reminders.v1';
const OWNER_KEY = `${STORAGE_KEY}.mealOwner`;
const MEAL_IDS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
const MEAL_ID_START = 1000;
const DAYS_AHEAD = 7;

export const DEFAULT_REMINDERS: Reminder[] = [
  { id: 101, label: 'Frukost', title: 'Frukost', body: 'Du kan skriva upp din frukost när det passar.', hour: 8, minute: 0, meal: 'breakfast', enabled: true },
  { id: 102, label: 'Lunch', title: 'Lunch', body: 'Du kan skriva upp din lunch när det passar.', hour: 12, minute: 0, meal: 'lunch', enabled: true },
  { id: 103, label: 'Middag', title: 'Middag', body: 'Du kan skriva upp din middag när det passar.', hour: 18, minute: 0, meal: 'dinner', enabled: true },
  { id: 107, label: 'Mellanmål', title: 'Mellanmål', body: 'Du kan skriva upp ditt mellanmål när det passar.', hour: 15, minute: 0, meal: 'snack', enabled: false },
  { id: 104, label: 'Vatten', title: 'Vatten', body: 'En påminnelse från Viktio om ditt vattenmål.', hour: 15, minute: 0, enabled: false },
  { id: 105, label: 'Kvällens avstämning', title: 'Hur var dagen?', body: 'Du kan skriva upp sömn, humör och vanor när det passar.', hour: 21, minute: 0, enabled: true },
  { id: 106, label: 'Veckovägning', title: 'Veckovägning', body: 'Din valda påminnelse om att väga dig.', hour: 7, minute: 30, weekday: Weekday.Monday, enabled: true },
];

const legacyMealIds = new Set(DEFAULT_REMINDERS.filter((reminder) => reminder.meal).map(({ id }) => id));

export const remindersSupported = () => Capacitor.isNativePlatform();

export function loadReminders(): Reminder[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Pick<Reminder, 'id' | 'hour' | 'minute' | 'enabled'>[] | null;
    return DEFAULT_REMINDERS.map((reminder) => {
      const row = saved?.find(({ id }) => id === reminder.id);
      if (!row) return reminder;
      return {
        ...reminder,
        hour: Number.isInteger(row.hour) && row.hour >= 0 && row.hour < 24 ? row.hour : reminder.hour,
        minute: Number.isInteger(row.minute) && row.minute >= 0 && row.minute < 60 ? row.minute : reminder.minute,
        enabled: typeof row.enabled === 'boolean' ? row.enabled : reminder.enabled,
      };
    });
  } catch {
    return DEFAULT_REMINDERS;
  }
}

type LoggedMeal = { logged_at: string; meal_type: MealType };
type ScheduledMeal = LocalNotificationSchema & { schedule: { at: Date; allowWhileIdle: true } };

export function mealNotifications(reminders: Reminder[], logged: LoggedMeal[], now: Date, userId: string): ScheduledMeal[] {
  const loggedSlots = new Set(logged.map(({ logged_at, meal_type }) => `${logged_at}:${meal_type}`));
  const result: ScheduledMeal[] = [];
  for (let offset = 0; offset < DAYS_AHEAD; offset++) {
    const date = shiftLocalDate(toLocalDate(now), offset);
    for (const { meal, hour, minute, enabled, title, body } of reminders) {
      if (!meal || !enabled || loggedSlots.has(`${date}:${meal}`)) continue;
      const at = new Date(`${date}T00:00:00`);
      at.setHours(hour, minute, 0, 0);
      if (at <= now) continue;
      result.push({
        id: MEAL_ID_START + at.getDay() * MEAL_IDS.length + MEAL_IDS.indexOf(meal), title, body,
        schedule: { at, allowWhileIdle: true },
        extra: { meal, userId },
      });
    }
  }
  return result;
}

export function mealNotificationHref(extra: unknown, userId: string, now = new Date()) {
  if (!extra || typeof extra !== 'object' || !('meal' in extra) || !('userId' in extra)) return null;
  if (extra.userId !== userId || typeof extra.meal !== 'string'
    || !Object.prototype.hasOwnProperty.call(MEALS, extra.meal)) return null;
  return withLogContext('/app/mat/sok', { date: toLocalDate(now), meal: extra.meal as MealType });
}

const WEIGH_IN_ID = 106;
const restoreWeightReminder = new Set<string>();
let notificationWork: Promise<unknown> = Promise.resolve();
let scheduledOwner: string | null = null;
let scheduledTimes = new Map<number, number>();
let sessionSettings: { userId: string; reminders: Reminder[] } | null = null;

function runInOrder<T>(operation: () => Promise<T>): Promise<T> {
  const result = notificationWork.then(operation);
  notificationWork = result.catch(() => {});
  return result;
}

function restoreKey(userId: string) {
  return `${STORAGE_KEY}.restoreWeight:${userId}`;
}

function setRestore(userId: string, restore: boolean) {
  if (restore) restoreWeightReminder.add(userId);
  else restoreWeightReminder.delete(userId);
  try {
    if (restore) localStorage.setItem(restoreKey(userId), '1');
    else localStorage.removeItem(restoreKey(userId));
  } catch {
    // The in-memory marker still covers this session.
  }
}

function needsRestore(userId: string) {
  try {
    return restoreWeightReminder.has(userId) || localStorage.getItem(restoreKey(userId)) === '1';
  } catch {
    return restoreWeightReminder.has(userId);
  }
}

async function scheduleRecurring(active: Reminder[]) {
  if (!active.length) return;
  await LocalNotifications.schedule({
    notifications: active.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      schedule: { on: { hour: r.hour, minute: r.minute, ...(r.weekday ? { weekday: r.weekday } : {}) }, allowWhileIdle: true },
    })),
  });
}

function isManagedMeal(id: number) {
  return legacyMealIds.has(id) || (id >= MEAL_ID_START && id < MEAL_ID_START + DAYS_AHEAD * MEAL_IDS.length);
}

async function reconcileMeals(userId: string | null, settings: Reminder[], pendingIds: number[]) {
  let desired: ScheduledMeal[] = [];
  if (userId && settings.some((r) => r.meal && r.enabled)) {
    const now = new Date();
    const from = toLocalDate(now);
    const { data, error, count } = await supabase.from('food_log').select('logged_at, meal_type', { count: 'exact' })
      .eq('user_id', userId).gte('logged_at', from).lte('logged_at', shiftLocalDate(from, DAYS_AHEAD - 1));
    if (error || count !== data?.length) throw new Error('Kunde inte läsa dagboken för påminnelserna');
    desired = mealNotifications(settings, data as LoggedMeal[], now, userId);
  }

  const nextTimes = new Map(desired.map(({ id, schedule }) => [id, schedule.at.getTime()]));
  const matches = (id: number) => userId === scheduledOwner && scheduledTimes.has(id)
    && nextTimes.get(id) === scheduledTimes.get(id);
  const obsolete = pendingIds.filter((id) => isManagedMeal(id) && !matches(id));
  if (obsolete.length) await LocalNotifications.cancel({ notifications: obsolete.map((id) => ({ id })) });
  const updates = desired.filter(({ id }) => !matches(id) || !pendingIds.includes(id));
  if (updates.length) await LocalNotifications.schedule({ notifications: updates });
  scheduledOwner = userId;
  scheduledTimes = nextTimes;
}

export function refreshMealReminders(userId: string | null, isCurrent = () => true): Promise<void> {
  if (!remindersSupported()) return Promise.resolve();
  return runInOrder(async () => {
    if (!isCurrent()) return;
    const { display } = await LocalNotifications.checkPermissions();
    if (display !== 'granted') return;
    const { notifications } = await LocalNotifications.getPending();
    const pending = notifications.map(({ id }) => id);
    if (!isCurrent()) return;
    let owner = sessionSettings?.userId ?? null;
    if (!owner) {
      try {
        owner = localStorage.getItem(OWNER_KEY);
        // Existing daily notifications are migrated on the first signed-in launch.
        if (!owner && userId && pending.some((id) => legacyMealIds.has(id))) {
          owner = userId;
          localStorage.setItem(OWNER_KEY, owner);
        }
      } catch {
        // Explicit settings still work for this session.
      }
    }
    const activeUser = userId === owner ? userId : null;
    await reconcileMeals(activeUser, sessionSettings?.userId === activeUser ? sessionSettings.reminders : loadReminders(), pending);
  });
}

export function syncWeightReminderPause(userId: string, paused: boolean): Promise<void> {
  if (!remindersSupported()) return Promise.resolve();
  return runInOrder(async () => {
    if (paused) {
      const { notifications } = await LocalNotifications.getPending();
      if (notifications.some(({ id }) => id === WEIGH_IN_ID)) setRestore(userId, true);
      await LocalNotifications.cancel({ notifications: [{ id: WEIGH_IN_ID }] });
    } else if (needsRestore(userId)) {
      const settings = sessionSettings?.userId === userId ? sessionSettings.reminders : loadReminders();
      const reminder = settings.find(({ id }) => id === WEIGH_IN_ID);
      if (reminder?.enabled) {
        const { display } = await LocalNotifications.checkPermissions();
        if (display !== 'granted') return;
        await scheduleRecurring([reminder]);
      }
      setRestore(userId, false);
    }
  });
}

export function saveReminders(reminders: Reminder[], userId: string, pointsPaused: boolean): Promise<boolean> {
  return runInOrder(async () => {
    const settings = reminders.map(({ id, hour, minute, enabled }) => ({ id, hour, minute, enabled }));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      localStorage.setItem(OWNER_KEY, userId);
    } catch {
      // Storage unavailable; scheduling below still applies for this session.
    }
    sessionSettings = { userId, reminders };
    if (!remindersSupported()) return false;
    const recurring = DEFAULT_REMINDERS.filter((r) => !r.meal);
    await LocalNotifications.cancel({ notifications: recurring.map(({ id }) => ({ id })) });
    const permission = await LocalNotifications.requestPermissions();
    if (permission.display !== 'granted') return false;

    const active = reminders.filter((r) => r.enabled);
    setRestore(userId, pointsPaused && active.some((r) => r.id === WEIGH_IN_ID));
    const { notifications } = await LocalNotifications.getPending();
    await scheduleRecurring(active.filter((r) => !r.meal && (!pointsPaused || r.id !== WEIGH_IN_ID)));
    await reconcileMeals(userId, reminders, notifications.map(({ id }) => id));
    return true;
  });
}
