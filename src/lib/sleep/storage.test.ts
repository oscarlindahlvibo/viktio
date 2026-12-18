import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const upsert = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/client', () => ({ supabase: { from: () => ({ upsert }) } }));
import { clearDraft, readDraft, saveDraft, sessionFromDraft, writeDraft, type Draft } from './storage';
const draft = (): Draft => ({ id: 's', userId: 'owner', start: 0, last: 30_000, completed: false, windows: [{ at: 0, duration: 30_000, activity: 0.1, sound: 0.2, peaks: 2 }] });
beforeEach(() => {
  const memory = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => memory.set(key, value), removeItem: (key: string) => memory.delete(key) });
  upsert.mockReset(); upsert.mockResolvedValue({ error: null });
});
afterEach(() => vi.unstubAllGlobals());
describe('nattens lagring', () => {
  it('avgränsar lokal kontrollpunkt per användare och rensar efter avslut', () => {
    writeDraft(draft()); expect(readDraft('owner')).toEqual(draft()); expect(readDraft('other')).toBeNull();
    clearDraft('owner'); expect(readDraft('owner')).toBeNull();
  });
  it('visar återställningstiden som lucka utan att ändra uppmätt kontrollpunkt', () => {
    const d = draft(), session = sessionFromDraft(d, 90_000);
    expect(session.stages.at(-1)).toMatchObject({ at: 30_000, duration: 60_000, phase: 'gap' });
    expect(session.time_in_bed_min).toBe(1.5); expect(d.last).toBe(30_000); expect(d.windows).toHaveLength(1);
    expect(session.stages[0].windows).toEqual([[30_000, 0.1, 0.2, 2]]);
    expect(session.sound_events).toEqual([{ at: 0, level: 0.2, count: 2 }]);
  });
  it('skriver samma ID utan att skriva över känsla eller taggar', async () => {
    await saveDraft(draft()); const row = upsert.mock.calls[0][0];
    expect(row.id).toBe('s'); expect(row).not.toHaveProperty('morning_feeling'); expect(row).not.toHaveProperty('tags');
    expect(upsert.mock.calls[0][1]).toEqual({ onConflict: 'id' });
  });
  it('behåller lokal kopia när nätverkssparandet misslyckas', async () => {
    upsert.mockResolvedValue({ error: new Error('offline') });
    await expect(saveDraft(draft())).rejects.toThrow('offline'); expect(readDraft('owner')).toEqual(draft());
  });
});
