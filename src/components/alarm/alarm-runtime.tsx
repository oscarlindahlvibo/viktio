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

  // Viktio's ring screen owns the sound. For a mission alarm a system alarm stays armed one minute after the
  // latest activity in the app (touch, key or movement). Lying still, locking the phone or muting the media
  // volume lets the system alarm ring again at alarm volume. Ending the ring silences everything.
  const active = state?.active;
  const activeKey = active ? `${active.id}:${active.version}:${active.at}` : '';
  useEffect(() => {
    if (!active || !Capacitor.isNativePlatform()) return;
    if (active.alarm.mission.kind === 'none') {
      void finishNativeAlarm();
      return;
    }
    let armedAt = 0;
    const arm = () => {
      const now = Date.now();
      if (now - armedAt < 10_000) return;
      armedAt = now;
      void armAlarmRepeat(active.alarm, now + MINUTE);
    };
    const onMotion = (event: DeviceMotionEvent) => {
      const a = event.acceleration ?? event.accelerationIncludingGravity;
      if (!a) return;
      const force = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0);
      // Without gravity, small numbers are noise; with gravity, a still phone reads about 9.8.
      if (event.acceleration ? force > 2.5 : Math.abs(force - 9.81) > 3) arm();
    };
    arm();
    const events = ['pointerdown', 'keydown', 'touchstart'] as const;
    for (const name of events) document.addEventListener(name, arm, { passive: true });
    window.addEventListener('devicemotion', onMotion);
    return () => {
      for (const name of events) document.removeEventListener(name, arm);
      window.removeEventListener('devicemotion', onMotion);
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
