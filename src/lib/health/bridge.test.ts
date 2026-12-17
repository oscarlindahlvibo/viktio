import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shiftLocalDate, toLocalDate } from '@/lib/dates';
import { syncHealth } from '@/lib/health-sync';
import { exportWeightToHealth } from './export';
import { VIKTIO_HEALTH_SOURCE } from './import';
import { healthPreferences, lastHealthSync, saveHealthPreferences } from './preferences';

const mocks = vi.hoisted(() => ({
  platform: vi.fn(),
  available: vi.fn(),
  checkAuthorization: vi.fn(),
  readSamples: vi.fn(),
  saveSample: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: mocks.platform, isNativePlatform: () => true },
}));
vi.mock('@capgo/capacitor-health', () => ({
  Health: {
    isAvailable: mocks.available,
    readSamples: mocks.readSamples,
    checkAuthorization: mocks.checkAuthorization,
    saveSample: mocks.saveSample,
  },
}));
vi.mock('@/lib/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));

const defaults = { steps: false, activity: false, weight: false, exportWeight: false };

beforeEach(() => {
  vi.resetAllMocks();
  const storage = new Map<string, string>([['viktio.health.connected', '1']]);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  mocks.platform.mockReturnValue('android');
  mocks.available.mockResolvedValue({ available: true });
});

afterEach(() => { vi.unstubAllGlobals(); });

describe('hälsobryggan', () => {
  it('håller medgivanden per konto och återanvänder inte den gamla enhetsinställningen', async () => {
    saveHealthPreferences('ägare', { ...defaults, steps: true });
    expect(healthPreferences('ett annat konto')).toEqual(defaults);
    await syncHealth('ett annat konto', 75);
    expect(mocks.readSamples).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('läser bara tillåtna uppgifter och sparar via den atomära importen', async () => {
    saveHealthPreferences('ägare', { ...defaults, steps: true, weight: true });
    mocks.checkAuthorization.mockResolvedValue({ readAuthorized: ['steps'] });
    const date = shiftLocalDate(toLocalDate(), -1);
    mocks.readSamples.mockResolvedValue({ samples: [{
      dataType: 'steps', unit: 'count', sourceId: 'example.watch', value: 11000,
      startDate: new Date(`${date}T10:00:00`).toISOString(),
      endDate: new Date(`${date}T11:00:00`).toISOString(),
    }] });
    mocks.rpc.mockResolvedValueOnce({ data: [], error: null }).mockResolvedValueOnce({ data: 0, error: null });

    const first = syncHealth('ägare', 75);
    expect(syncHealth('ägare', 75)).toBe(first);
    expect(await first).toEqual({ days: 1, weights: 0, missingPermission: true });
    expect(mocks.checkAuthorization).toHaveBeenCalledWith({ read: ['steps', 'weight'] });
    expect(mocks.readSamples).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenLastCalledWith('save_health_import', expect.objectContaining({
      p_user: 'ägare', p_days: [expect.objectContaining({ date, steps: 11000, stepKcal: 200 })], p_weights: [],
    }));
    expect(lastHealthSync('ägare')).toBeTruthy();
  });

  it('hämtar vikt på iOS utan att tolka tomt svar som beviljad läsbehörighet', async () => {
    mocks.platform.mockReturnValue('ios');
    saveHealthPreferences('ägare', { ...defaults, weight: true });
    mocks.readSamples.mockResolvedValue({ samples: [] });
    expect(await syncHealth('ägare', 75)).toMatchObject({ days: 0, weights: 0 });
    expect(mocks.checkAuthorization).not.toHaveBeenCalled();
    expect(mocks.readSamples).toHaveBeenCalledWith(expect.objectContaining({ dataType: 'weight' }));
    expect(lastHealthSync('ägare')).toBeNull();
  });

  it('skriver vikt först efter aktiverat reglage och kontrollerad skrivbehörighet', async () => {
    const loggedAt = '2026-12-17T09:00:00Z';
    const entry = { userId: 'ägare', weightKg: 77.3, loggedAt };
    expect(await exportWeightToHealth(entry)).toBe('disabled');
    saveHealthPreferences('ägare', { ...defaults, exportWeight: true });
    mocks.checkAuthorization.mockResolvedValueOnce({ writeAuthorized: [] });
    expect(await exportWeightToHealth(entry)).toBe('failed');
    expect(mocks.saveSample).not.toHaveBeenCalled();

    mocks.checkAuthorization.mockResolvedValueOnce({ writeAuthorized: ['weight'] });
    mocks.saveSample.mockResolvedValueOnce(undefined);
    expect(await exportWeightToHealth(entry)).toBe('saved');
    expect(mocks.saveSample).toHaveBeenCalledWith({
      dataType: 'weight', value: 77.3, unit: 'kilogram', startDate: loggedAt, endDate: loggedAt,
    });

    saveHealthPreferences('ägare', { ...defaults, weight: true });
    mocks.readSamples.mockResolvedValueOnce({ samples: [{
      dataType: 'weight', unit: 'kilogram', startDate: loggedAt, endDate: loggedAt, value: 77.3, sourceId: VIKTIO_HEALTH_SOURCE,
    }] });
    mocks.checkAuthorization.mockResolvedValueOnce({ readAuthorized: ['weight'] });
    mocks.rpc.mockResolvedValueOnce({ data: [] });
    expect(await syncHealth('ägare', 75)).toMatchObject({ weights: 0 });
    expect(mocks.rpc).not.toHaveBeenCalledWith('save_health_import', expect.anything());
  });
});
