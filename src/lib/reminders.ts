import { Capacitor } from '@capacitor/core';
import { LocalNotifications, Weekday } from '@capacitor/local-notifications';

// Reminders are scheduled on the device itself, so they work without a push server.
export interface Reminder {
  id: number;
  label: string;
  title: string;
  body: string;
  hour: number;
  minute: number;
  weekday?: Weekday;
  enabled: boolean;
}

const STORAGE_KEY = 'viktio.reminders.v1';

export const DEFAULT_REMINDERS: Reminder[] = [
  { id: 101, label: 'Frukost', title: 'Dags för frukost', body: 'Vill du skriva upp din frukost?', hour: 8, minute: 0, enabled: true },
  { id: 102, label: 'Lunch', title: 'Lunchdags', body: 'Vill du skriva upp din lunch?', hour: 12, minute: 0, enabled: true },
  { id: 103, label: 'Middag', title: 'Middag', body: 'Vill du skriva upp din middag?', hour: 18, minute: 0, enabled: true },
  { id: 104, label: 'Vatten', title: 'Drick ett glas vatten', body: 'Ett glas nu tar dig närmare dagens vattenmål.', hour: 15, minute: 0, enabled: false },
  { id: 105, label: 'Kvällens check-in', title: 'Hur var dagen?', body: 'Logga sömn, humör och vanor på en minut.', hour: 21, minute: 0, enabled: true },
  { id: 106, label: 'Veckovägning', title: 'Dags att väga dig', body: 'Samma tid varje vecka ger den mest rättvisande kurvan.', hour: 7, minute: 30, weekday: Weekday.Monday, enabled: true },
];

export const remindersSupported = () => Capacitor.isNativePlatform();

export function loadReminders(): Reminder[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Pick<Reminder, 'id' | 'hour' | 'minute' | 'enabled'>[] | null;
    if (!saved) return DEFAULT_REMINDERS;
    return DEFAULT_REMINDERS.map((r) => ({ ...r, ...saved.find((s) => s.id === r.id) }));
  } catch {
    return DEFAULT_REMINDERS;
  }
}

const WEIGH_IN_ID = 106;
const restoreWeightReminder = new Set<string>();
let notificationWork: Promise<unknown> = Promise.resolve();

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

async function scheduleReminders(active: Reminder[]) {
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

export function syncWeightReminderPause(userId: string, paused: boolean): Promise<void> {
  if (!remindersSupported()) return Promise.resolve();
  return runInOrder(async () => {
    if (paused) {
      const { notifications } = await LocalNotifications.getPending();
      if (notifications.some(({ id }) => id === WEIGH_IN_ID)) setRestore(userId, true);
      await LocalNotifications.cancel({ notifications: [{ id: WEIGH_IN_ID }] });
    } else if (needsRestore(userId)) {
      const reminder = loadReminders().find(({ id }) => id === WEIGH_IN_ID);
      if (reminder?.enabled) {
        const { display } = await LocalNotifications.checkPermissions();
        if (display !== 'granted') return;
        await scheduleReminders([reminder]);
      }
      setRestore(userId, false);
    }
  });
}

export function saveReminders(reminders: Reminder[], userId: string, pointsPaused: boolean): Promise<boolean> {
  return runInOrder(async () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reminders.map(({ id, hour, minute, enabled }) => ({ id, hour, minute, enabled }))));
    } catch {
      // Storage unavailable; scheduling below still applies for this session.
    }
    if (!remindersSupported()) return false;
    await LocalNotifications.cancel({ notifications: DEFAULT_REMINDERS.map((r) => ({ id: r.id })) });
    const permission = await LocalNotifications.requestPermissions();
    if (permission.display !== 'granted') return false;

    const active = reminders.filter((r) => r.enabled);
    await scheduleReminders(active.filter((r) => !pointsPaused || r.id !== WEIGH_IN_ID));
    setRestore(userId, pointsPaused && active.some((r) => r.id === WEIGH_IN_ID));
    return true;
  });
}
