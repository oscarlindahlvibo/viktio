import type { Alarm } from './contract';

export const MINUTE = 60_000;
/** How long after its time an alarm still rings when Viktio is opened. Matches the native mission repeat (up to an hour). */
export const RING_GRACE = 60 * MINUTE;
export const CHAIN_LENGTH = 11;

export function nextRingTime(alarm: Alarm, from: Date, after = -Infinity): Date | null {
  if (!alarm.enabled || !/^([01]\d|2[0-3]):[0-5]\d$/.test(alarm.time)) return null;
  const [hours, minutes] = alarm.time.split(':').map(Number);
  const start = new Date(Math.max(from.getTime(), after + 1));
  for (let offset = 0; offset <= 7; offset++) {
    // Construct each local calendar day independently, including days that are 23 or 25 hours long.
    const noon = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset, 12);
    if (alarm.days.length && !alarm.days.includes(noon.getDay())) continue;
    // Date moves a missing time forward by the DST gap and chooses the first repeated time.
    const at = new Date(noon.getFullYear(), noon.getMonth(), noon.getDate(), hours, minutes);
    if (at >= start) return at;
  }
  return null;
}

export function snoozeTime(minutes: Alarm['snoozeMin'], from: Date): Date | null {
  return minutes ? new Date(from.getTime() + minutes * MINUTE) : null;
}

export function notificationTimes(at: number) {
  return Array.from({ length: CHAIN_LENGTH }, (_, index) => at + index * MINUTE);
}
