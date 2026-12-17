import { Capacitor, registerPlugin } from '@capacitor/core';
import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { Fix } from './math';

const background = registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation');

export const nativeTracking = Capacitor.isNativePlatform();

export function openLocationSettings() {
  return background.openSettings();
}

export async function watchOutdoorLocation(onFix: (fix: Fix) => void, onError: (denied: boolean) => void) {
  if (nativeTracking) {
    if (Capacitor.getPlatform() === 'android') {
      try {
        if ((await LocalNotifications.checkPermissions()).display === 'prompt') {
          await LocalNotifications.requestPermissions();
        }
      } catch {
        // Location can still be started when notification permissions are unavailable.
      }
    }
    const id = await background.addWatcher({
      backgroundTitle: 'Utepass pågår',
      backgroundMessage: 'Viktio använder din plats för att registrera passet.',
      requestPermissions: true,
      stale: false,
      distanceFilter: 0,
    }, (location, error) => {
      if (error || !location) {
        onError(error?.code === 'NOT_AUTHORIZED');
        return;
      }
      onFix({
        coordinate: [location.longitude, location.latitude], time: location.time ?? Date.now(),
        accuracy: location.accuracy, altitude: location.altitude, altitudeAccuracy: location.altitudeAccuracy,
      });
    });
    return () => background.removeWatcher({ id });
  }

  if (!navigator.geolocation) throw new Error('GPS saknas');
  const id = navigator.geolocation.watchPosition(({ coords, timestamp }) => {
    onFix({
      coordinate: [coords.longitude, coords.latitude], time: timestamp,
      accuracy: coords.accuracy, altitude: coords.altitude, altitudeAccuracy: coords.altitudeAccuracy,
    });
  }, (error) => onError(error.code === 1), { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  return () => navigator.geolocation.clearWatch(id);
}
