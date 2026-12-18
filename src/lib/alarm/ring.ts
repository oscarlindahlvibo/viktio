// Placeholder owned by v6-k3 (alarm scheduling). Sleep tracking calls these.
import type { Alarm, RingReason } from './contract';

/** Starts ringing now (sound, vibration, ringing screen). Used by smart wake in night mode. */
export async function ringNow(_alarm: Alarm, _reason: RingReason): Promise<void> {}

/** The next enabled alarm and when it fires, or null. */
export async function nextAlarm(_from: Date = new Date()): Promise<{ alarm: Alarm; at: Date } | null> {
  return null;
}
