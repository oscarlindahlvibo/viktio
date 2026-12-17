import { LocalNotifications } from '@capacitor/local-notifications';
import { remindersSupported } from '@/lib/reminders';
import type { DietSettings } from './index';

// Own ID, outside the existing 101–107 and 1000–1027 reminder ranges.
// A single upcoming opening avoids an indefinite schedule after the plan changes.
const WINDOW_REMINDER = 2501;
export function windowReminder(settings: DietSettings, now = new Date()) {
  if (!['16:8', '14:10'].includes(settings.fasting_mode) || !/^([01]\d|2[0-3]):[0-5]\d(:00)?$/.test(settings.fasting_window_start)) return null;
  const [hour, minute] = settings.fasting_window_start.split(':').map(Number);
  const at = new Date(now);
  at.setHours(hour, minute, 0, 0);
  if (at <= now) at.setDate(at.getDate() + 1);
  return {
    id: WINDOW_REMINDER,
    title: 'Ditt valda ätfönster börjar',
    body: 'Tiderna är ett stöd. Ät när du behöver.',
    schedule: { at, allowWhileIdle: true },
  };
}
export async function cancelWindowReminder() {
  if (remindersSupported()) await LocalNotifications.cancel({ notifications: [{ id: WINDOW_REMINDER }] });
}
export async function saveWindowReminder(settings: DietSettings, enabled: boolean) {
  if (!remindersSupported()) return false;
  await cancelWindowReminder();
  const reminder = windowReminder(settings);
  if (!enabled || !reminder) return false;
  if ((await LocalNotifications.requestPermissions()).display !== 'granted') return false;
  await LocalNotifications.schedule({ notifications: [reminder] });
  return true;
}
