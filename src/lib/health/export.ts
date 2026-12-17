import { Capacitor } from '@capacitor/core';
import { Health } from '@capgo/capacitor-health';
import { healthPreferences } from './preferences';

type WeightExport = { userId: string; weightKg: number; loggedAt: string };
export type WeightExportResult = 'disabled' | 'saved' | 'failed';

export async function exportWeightToHealth({ userId, weightKg, loggedAt }: WeightExport): Promise<WeightExportResult> {
  if (!Capacitor.isNativePlatform() || !healthPreferences(userId).exportWeight) return 'disabled';
  if (!Number.isFinite(weightKg) || weightKg <= 0 || !Number.isFinite(Date.parse(loggedAt))) return 'failed';
  try {
    if (!(await Health.isAvailable()).available) return 'failed';
    const authorization = await Health.checkAuthorization({ write: ['weight'] });
    if (!authorization.writeAuthorized.includes('weight') || !healthPreferences(userId).exportWeight) return 'failed';
    await Health.saveSample({
      dataType: 'weight', value: weightKg, unit: 'kilogram', startDate: loggedAt, endDate: loggedAt,
    });
    return 'saved';
  } catch {
    return 'failed';
  }
}
