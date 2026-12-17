import { describe, expect, it, vi } from 'vitest';

const { from, rpc, available, samples } = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), available: vi.fn(), samples: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({ supabase: { from, rpc } }));
vi.mock('@capgo/capacitor-health', () => ({ Health: { isAvailable: available, readSamples: samples } }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' } }));

const { stepKcal, STEP_BASELINE, syncHealth } = await import('../health-sync');

describe('stepKcal', () => {
  it('only counts steps above the baseline', () => {
    expect(stepKcal(STEP_BASELINE - 500, 75)).toBe(0);
    expect(stepKcal(STEP_BASELINE + 5000, 75)).toBe(200);
  });

  it('scales with body weight', () => {
    expect(stepKcal(16000, 100)).toBeGreaterThan(stepKcal(16000, 60));
  });
});

it('imports steps through one database call with zero bonus points', async () => {
  rpc.mockImplementation((name: string) => Promise.resolve(name === 'health_session_windows' ? { data: [], error: null } : { data: 0, error: null }));
  available.mockResolvedValue({ available: true });
  const end = new Date(Date.now() - 60_000);
  const start = new Date(end.getTime() - 30 * 60_000);
  samples.mockResolvedValueOnce({ samples: [{ startDate: start.toISOString(), endDate: end.toISOString(), value: 11000, unit: 'count', sourceId: 'com.apple.health' }] });
  const store = new Map<string, string>([['viktio.health.preferences:owner', JSON.stringify({ steps: true })]]);
  vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) });
  try {
    const result = await syncHealth('owner', 75);
    expect(result).toMatchObject({ days: 1, missingPermission: false });
    const save = rpc.mock.calls.find(([name]) => name === 'save_health_import');
    expect(save?.[1].p_days).toEqual([expect.objectContaining({ steps: 11000 })]);
    expect(JSON.stringify(save?.[1].p_days)).not.toMatch(/"bonus_points":[1-9]/);
  } finally {
    vi.unstubAllGlobals();
  }
});
