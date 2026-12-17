import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { Haptics } from '@capacitor/haptics';
import { KeepAwake } from '@capacitor-community/keep-awake';

export function vibrateWorkout() {
  if (Capacitor.isNativePlatform()) void Haptics.vibrate({ duration: 150 }).catch(() => undefined);
  else navigator.vibrate?.(150);
}

let nativeLock = Promise.resolve();

export function useWorkoutWakeLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    if (Capacitor.isNativePlatform()) {
      nativeLock = nativeLock.then(() => KeepAwake.keepAwake()).catch(() => undefined);
      return () => {
        nativeLock = nativeLock.then(() => KeepAwake.allowSleep()).catch(() => undefined);
      };
    }
    let disposed = false;
    let pending = false;
    let lock: WakeLockSentinel | undefined;
    const request = async () => {
      if (disposed || pending || document.hidden || !navigator.wakeLock || (lock && !lock.released)) return;
      pending = true;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (disposed) await lock.release();
      } catch {
        // The device or browser can deny a screen lock.
      } finally {
        pending = false;
      }
    };
    void request();
    document.addEventListener('visibilitychange', request);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', request);
      void lock?.release().catch(() => undefined);
    };
  }, [active]);
}
