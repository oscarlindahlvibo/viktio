import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { alarmSound, SILENT_SOUND } from './sounds';
import { alarmOutput } from './contract';
import { noticeKey, planNotifications, readAlarmNotice } from './notification-plan';
import { sameOccurrence, type AlarmState } from './storage';
import { RING_GRACE } from './schedule';
import { alarmKitStatus, requestAlarmKit, syncAlarmKit } from './alarmkit';

export async function alarmPermissions() {
  if (!Capacitor.isNativePlatform()) return { notifications: true, exact: true };
  const { display } = await LocalNotifications.checkPermissions();
  const android = Capacitor.getPlatform() === 'android';
  const exact = !android || (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted';
  return { notifications: display === 'granted', exact };
}

function noticeFromGroup(group: string | undefined) {
  if (!group?.startsWith('viktio-alarm:')) return null;
  try {
    return readAlarmNotice(JSON.parse(group.slice('viktio-alarm:'.length)));
  } catch {
    return null;
  }
}

/** iOS 26+: system alarms through AlarmKit ring in silent mode. Returns true when they replace notifications. */
async function useAlarmKit(state: AlarmState) {
  let status = await alarmKitStatus();
  if (status === 'notDetermined' && state.rows.some(({ alarm }) => alarm.enabled)) status = await requestAlarmKit();
  if (status !== 'authorized') return false;
  await syncAlarmKit(state);
  return true;
}

export async function reconcileAlarmNotifications(state: AlarmState) {
  if (!Capacitor.isNativePlatform()) return;
  const systemAlarms = await useAlarmKit(state);
  const now = Date.now();
  const { notifications: pending } = await LocalNotifications.getPending();
  const managed = pending.filter((item) => readAlarmNotice(item.extra));
  const otherCount = pending.length - managed.length;
  const android = Capacitor.getPlatform() === 'android';
  const permission = await alarmPermissions();
  const limit = android ? 120 : Math.max(0, Math.min(48, 64 - otherCount));
  const plan = permission.notifications && !systemAlarms ? planNotifications(state, now, limit) : [];
  const remaining = new Map(plan.map(({ alarm, notice }) => {
    const timed = android ? { ...notice, exact: permission.exact } : notice;
    return [noticeKey(timed), { alarm, notice: timed }];
  }));
  const obsolete = managed.filter(({ extra }) => !remaining.delete(noticeKey(readAlarmNotice(extra)!)));
  if (obsolete.length) await LocalNotifications.cancel({ notifications: obsolete });
  const { notifications: delivered } = await LocalNotifications.getDeliveredNotifications();
  const stale = delivered.filter(({ extra, group }) => {
    // Android v7 omits Capacitor extra from delivered notifications; it returns the group.
    const notice = readAlarmNotice(extra) ?? noticeFromGroup(group);
    if (!notice) return false;
    if (state.active && sameOccurrence(state.active, notice)) return false;
    const row = state.rows.find(({ alarm }) => alarm.id === notice.id);
    return !row?.alarm.enabled || row.version !== notice.version
      || (row.lastAt !== undefined && notice.at <= row.lastAt)
      || (row.snoozeAt !== undefined && notice.at !== row.snoozeAt)
      || now - notice.fireAt > RING_GRACE;
  });
  if (stale.length) await LocalNotifications.removeDeliveredNotifications({ notifications: stale });

  const ids = new Set([...pending, ...delivered].map(({ id }) => id));
  const channels = new Set<string>();
  const updates: LocalNotificationSchema[] = [];
  for (const [key, { alarm, notice }] of remaining) {
    let hash = 0;
    for (let index = 0; index < key.length; index++) hash = Math.imul(hash, 31) + key.charCodeAt(index) | 0;
    let id = 100_000_000 + ((hash >>> 0) % 1_000_000_000);
    while (ids.has(id)) id++;
    ids.add(id);
    const sound = alarmSound(alarm.sound);
    const output = alarmOutput(alarm);
    const file = output === 'vibration' ? SILENT_SOUND : `${sound.id}.wav`;
    const channelId = output === 'vibration' ? 'viktio-alarm-vibration-v1' : `viktio-alarm-${sound.id}-${output}-v1`;
    if (android && !channels.has(channelId)) {
      await LocalNotifications.createChannel({
        id: channelId,
        name: output === 'vibration' ? 'Väckarklocka – bara vibration' : `Väckarklocka – ${sound.label}${output === 'sound' ? ' utan vibration' : ''}`,
        ...(output === 'vibration' ? {} : { sound: file }),
        importance: 4, visibility: 0, vibration: output !== 'sound',
      });
      channels.add(channelId);
    }
    updates.push({
      id, title: alarm.label || 'Väckarklocka', body: 'Öppna väckarklockan',
      sound: file, ...(android ? { channelId, group: `viktio-alarm:${JSON.stringify(notice)}` } : {}),
      schedule: { at: new Date(notice.fireAt), allowWhileIdle: true },
      extra: notice,
    });
  }
  const future = updates.filter(({ schedule }) => schedule!.at!.getTime() > Date.now());
  if (future.length) await LocalNotifications.schedule({ notifications: future });
}
