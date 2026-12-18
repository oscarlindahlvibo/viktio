import { useEffect, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import {
  alarmSnapshot, checkAlarmClock, openAlarmNotice, refreshAlarmNotifications, reloadAlarms, subscribeToAlarms,
} from '@/lib/alarm/ring';
import { readAlarmNotice } from '@/lib/alarm/notification-plan';
import { unlockAlarmAudio } from '@/lib/alarm/playback';
import { ALARM_STORAGE_KEY } from '@/lib/alarm/storage';

export default function AlarmRuntime() {
  const state = useSyncExternalStore(subscribeToAlarms, alarmSnapshot);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!state?.active) return;
    const url = `/app/larm/ringer?id=${encodeURIComponent(state.active.id)}`;
    if (pathname + search !== url) navigate(url, { replace: true });
  }, [state?.active, pathname, search, navigate]);

  useEffect(() => {
    let disposed = false;
    const handles: PluginListenerHandle[] = [];
    const keep = (handle: PluginListenerHandle) => {
      if (disposed) void handle.remove();
      else handles.push(handle);
    };
    const check = () => { void checkAlarmClock().catch(() => undefined); };
    const resume = () => {
      check();
      void refreshAlarmNotifications();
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
