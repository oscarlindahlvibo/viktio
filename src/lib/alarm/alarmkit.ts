import { Capacitor, registerPlugin } from '@capacitor/core';
import { alarmOutput, type Alarm } from './contract';
import { alarmSound, SILENT_SOUND } from './sounds';
import type { AlarmState } from './storage';

/** A system alarm mirrored into iOS AlarmKit (iOS 26 and later). */
export type NativeAlarmSpec = {
  key: string;
  alarmId: string;
  title: string;
  sound: string;
  mission: boolean;
  hour: number;
  minute: number;
  /** 0 = Sunday … 6 = Saturday. Weekly when set and `at` is missing. */
  weekdays: number[];
  /** Absolute time in ms for one-off alarms and snoozes. */
  at?: number;
};

type Authorization = 'authorized' | 'denied' | 'notDetermined' | 'unavailable';

type ViktioAlarmPlugin = {
  status(): Promise<{ available: boolean; authorization: Authorization }>;
  requestAuthorization(): Promise<{ available: boolean; authorization: Authorization }>;
  sync(options: { alarms: NativeAlarmSpec[] }): Promise<void>;
  armRepeat(options: { alarm: NativeAlarmSpec; at: number }): Promise<void>;
  finish(): Promise<void>;
  takeStopped(): Promise<{ stopped: { alarmId: string; at: number }[] }>;
};

const plugin = registerPlugin<ViktioAlarmPlugin>('ViktioAlarm');
const supported = () => Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('ViktioAlarm');

export async function alarmKitStatus(): Promise<Authorization> {
  if (!supported()) return 'unavailable';
  try {
    const { available, authorization } = await plugin.status();
    return available ? authorization : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export async function requestAlarmKit(): Promise<Authorization> {
  if (!supported()) return 'unavailable';
  const { available, authorization } = await plugin.requestAuthorization();
  return available ? authorization : 'unavailable';
}

/** iOS plays system alarms itself, so the volume increase is built into separate tones (see scripts/generate-alarm-ramps.mjs). */
export function nativeSound(alarm: Pick<Alarm, 'sound' | 'output' | 'rampSec'>) {
  if (alarmOutput(alarm) === 'vibration') return SILENT_SOUND;
  const id = alarmSound(alarm.sound).id;
  return alarm.rampSec ? `${id}-ramp${alarm.rampSec}.caf` : `${id}.wav`;
}

export function nativeSpec(alarm: Alarm, key: string, at?: number): NativeAlarmSpec {
  const [hour, minute] = alarm.time.split(':').map(Number);
  return {
    key, alarmId: alarm.id, title: alarm.label || 'Väckarklocka',
    sound: nativeSound(alarm),
    mission: alarm.mission.kind !== 'none', hour, minute, weekdays: [...alarm.days], ...(at === undefined ? {} : { at }),
  };
}

/** Everything that should ring as a system alarm. Smart wake stays in night mode. */
export function nativeAlarmPlan(state: AlarmState, now: number): NativeAlarmSpec[] {
  const specs: NativeAlarmSpec[] = [];
  for (const row of state.rows) {
    if (!row.alarm.enabled || row.alarm.id === state.active?.id) continue;
    // The tone is part of the key so a changed sound file replaces alarms scheduled by older builds.
    const base = `${row.alarm.id}:${row.version}:${nativeSound(row.alarm)}`;
    if (row.snoozeAt !== undefined && row.snoozeAt > now) specs.push(nativeSpec(row.alarm, `${base}:snooze:${row.snoozeAt}`, row.snoozeAt));
    if (row.alarm.days.length) specs.push(nativeSpec(row.alarm, `${base}:weekly`));
    else if (row.onceAt !== undefined && row.onceAt > now && row.snoozeAt === undefined) {
      specs.push(nativeSpec(row.alarm, `${base}:once`, row.onceAt));
    }
  }
  return specs;
}

export async function syncAlarmKit(state: AlarmState) {
  await plugin.sync({ alarms: nativeAlarmPlan(state, Date.now()) });
}

/** While Viktio's ring screen shows a mission: ring again at `at` if the app is left. Also silences the system alarm. */
export function armAlarmRepeat(alarm: Alarm, at: number) {
  if (!supported()) return Promise.resolve();
  return plugin.armRepeat({ alarm: nativeSpec(alarm, `${alarm.id}:repeat`), at }).catch(() => undefined);
}

export function finishNativeAlarm() {
  if (!supported()) return Promise.resolve();
  return plugin.finish().catch(() => undefined);
}

export async function takeStoppedAlarms() {
  if (!supported()) return [];
  try {
    return (await plugin.takeStopped()).stopped;
  } catch {
    return [];
  }
}
