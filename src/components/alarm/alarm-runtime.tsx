import { useEffect, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import {
  acknowledgeStopped, alarmSnapshot, checkAlarmClock, openAlarmNotice, refreshAlarmNotifications, reloadAlarms, subscribeToAlarms,
} from '@/lib/alarm/ring';
import { readAlarmNotice } from '@/lib/alarm/notification-plan';
import { unlockAlarmAudio } from '@/lib/alarm/playback';
import { ALARM_STORAGE_KEY } from '@/lib/alarm/storage';
import { armAlarmRepeat, finishNativeAlarm, takeStoppedAlarms } from '@/lib/alarm/alarmkit';
import { MINUTE } from '@/lib/alarm/schedule';

export default function AlarmRuntime() {
  const state = useSyncExternalStore(subscribeToAlarms, alarmSnapshot);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!state?.active) return;
    const url = `/app/larm/ringer?id=${encodeURIComponent(state.active.id)}`;
    if (pathname + search !== url) navigate(url, { replace: true });
  }, [state?.active, pathname, search, navigate]);

  // Viktio's ring screen owns the sound. A mission alarm keeps a system alarm armed two minutes ahead,
  // so leaving the app before the mission is done makes it ring again. Ending the ring silences everything.
  const active = state?.active;
  const activeKey = active ? `${active.id}:${active.version}:${active.at}` : '';
  useEffect(() => {
    if (!active || !Capacitor.isNativePlatform()) return;
    if (active.alarm.mission.kind === 'none') {
      void finishNativeAlarm();
      return;
    }
    const arm = () => { void armAlarmRepeat(active.alarm, Date.now() + 2 * MINUTE); };
    arm();
    const timer = window.setInterval(arm, MINUTE);
    return () => {
      window.clearInterval(timer);
      void finishNativeAlarm();
    };
  }, [activeKey]); // eslint-disable-line react-hooks/exhaustive-deps -- re-arm per occurrence, not per state reload

  useEffect(() => {
    let disposed = false;
    const handles: PluginListenerHandle[] = [];
    const keep = (handle: PluginListenerHandle) => {
      if (disposed) void handle.remove();
      else handles.push(handle);
    };
    const check = () => { void checkAlarmClock().catch(() => undefined); };
    const resume = () => {
      // Stops pressed on the lock screen count as handled, before the clock check could ring again.
      void takeStoppedAlarms()
        .then((stopped) => Promise.all(stopped.map(({ alarmId, at }) => acknowledgeStopped(alarmId, at))))
        .then(() => checkAlarmClock())
        .then(() => { if (!alarmSnapshot()?.active) void finishNativeAlarm(); })
        .catch(() => undefined)
        .finally(() => { void refreshAlarmNotifications(); });
    };
    const onVisibility = () => { if (!document.hidden) resume(); };
    const onStorage = ({ key }: StorageEvent) => {
      if (key === ALARM_STORAGE_KEY) void reloadAlarms().then(check).catch(() => undefined);
    };
    const unlock = () => {
      void unlockAlarmAudio().then(() => {
        document.removeEventListener('pointerup', unlock);
        document.removeEventListener('keydown', unlock);
      }).catch(() => undefined);
    };
    if (Capacitor.isNativePlatform()) {
      const onNotice = (extra: unknown) => {
        const notice = readAlarmNotice(extra);
        if (!disposed && notice) void openAlarmNotice(notice).catch(() => undefined);
      };
      void LocalNotifications.addListener('localNotificationActionPerformed', ({ actionId, notification }) => { if (actionId === 'tap') onNotice(notification.extra); })
        .then(keep).catch(() => undefined);
      void LocalNotifications.addListener('localNotificationReceived', ({ extra }) => {
        if (!document.hidden) onNotice(extra);
      }).then(keep).catch(() => undefined);
      void App.addListener('appStateChange', ({ isActive }) => { if (isActive) resume(); }).then(keep).catch(() => undefined);
    }
    document.addEventListener('pointerup', unlock);
    document.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('storage', onStorage);
    const timer = window.setInterval(check, 1000);
    const refresh = window.setInterval(() => {
      if (!document.hidden) void refreshAlarmNotifications();
    }, 60_000);
    void checkAlarmClock().then(() => { if (!disposed) void refreshAlarmNotifications(); }).catch(() => undefined);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      window.clearInterval(refresh);
      document.removeEventListener('pointerup', unlock);
      document.removeEventListener('keydown', unlock);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('storage', onStorage);
      for (const handle of handles) void handle.remove();
    };
  }, []);

  return null;
}
