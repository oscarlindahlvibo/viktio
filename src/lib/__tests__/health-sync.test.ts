import { describe, expect, it, vi } from 'vitest';

const { from, available, samples } = vi.hoisted(() => ({ from: vi.fn(), available: vi.fn(), samples: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({ supabase: { from } }));
vi.mock('@capgo/capacitor-health', () => ({ Health: { isAvailable: available, readSamples: samples } }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));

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

it('writes synced activity rows with zero bonus even when steps have an energy estimate', async () => {
  const insert = vi.fn().mockResolvedValue({});
  const upsert = vi.fn().mockResolvedValue({});
  const filters = { eq: vi.fn().mockReturnThis(), in: vi.fn().mockResolvedValue({}) };
  from.mockImplementation((table: string) => table === 'daily_checkins' ? { upsert } : {
    insert, delete: () => filters,
  });
  available.mockResolvedValue({ available: true });
  samples.mockResolvedValueOnce({ samples: [{ startDate: '2026-12-16T12:00:00Z', value: 11000 }] });
  samples.mockResolvedValueOnce({ samples: [] });
  vi.stubGlobal('localStorage', { getItem: () => '1', setItem: vi.fn() });
  try {
    expect(await syncHealth('owner', 75)).toEqual({ days: 1, weights: 0 });
    expect(insert).toHaveBeenCalledWith([expect.objectContaining({ source: 'health_steps', bonus_points: 0, estimated_kcal: 200 })]);
    expect(upsert).toHaveBeenCalledWith([expect.objectContaining({ steps: 11000 })], { onConflict: 'user_id,date' });
  } finally {
    vi.unstubAllGlobals();
  }
});
