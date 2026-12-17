import { Capacitor } from '@capacitor/core';
import { Health, type AuthorizationOptions } from '@capgo/capacitor-health';

export type HealthPreference = 'steps' | 'weight' | 'activity' | 'exportWeight';
export type HealthPreferences = Record<HealthPreference, boolean>;

const empty: HealthPreferences = { steps: false, weight: false, activity: false, exportWeight: false };

export function healthPreferences(userId: string): HealthPreferences {
  try {
    const saved = JSON.parse(localStorage.getItem(`viktio.health.preferences:${userId}`) ?? '{}');
    return {
      steps: saved.steps === true,
      weight: saved.weight === true,
      activity: saved.activity === true,
      exportWeight: saved.exportWeight === true,
    };
  } catch {
    return { ...empty };
  }
}

export function saveHealthPreferences(userId: string, preferences: HealthPreferences) {
  localStorage.setItem(`viktio.health.preferences:${userId}`, JSON.stringify(preferences));
}

export function lastHealthSync(userId: string): string | null {
  try {
    return localStorage.getItem(`viktio.health.lastSync:${userId}`);
  } catch {
    return null;
  }
}

export function markHealthSynced(userId: string) {
  try {
    localStorage.setItem(`viktio.health.lastSync:${userId}`, new Date().toISOString());
  } catch {
    // The import has already been saved.
  }
}

export async function requestHealthPreference(preference: HealthPreference): Promise<boolean> {
  const request: AuthorizationOptions = preference === 'exportWeight' ? { write: ['weight'] }
    : { read: [preference === 'activity' ? 'calories' : preference] };
  const status = await Health.requestAuthorization(request);
  if (preference === 'exportWeight') return status.writeAuthorized.includes('weight');
  // iOS reports whether it displayed a request, without disclosing the user's read decision.
  return Capacitor.getPlatform() === 'ios' || status.readAuthorized.includes(request.read![0]);
}
