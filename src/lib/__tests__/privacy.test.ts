import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { collectMyData, PERSONAL_TABLES } from '../privacy';

const { from } = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({ supabase: { from } }));

describe('data export', () => {
  it('includes all user-owned and user-authored tables from the migrations, with their child rows', () => {
    const dir = new URL('../../../supabase/migrations/', import.meta.url);
    const sql = readdirSync(dir).filter((file) => file.endsWith('.sql'))
      .map((file) => readFileSync(new URL(file, dir), 'utf8')).join('\n');
    const tables = [...sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(?:public\.)?(\w+)\s*\(([\s\S]*?)\n\);/gi)];
    const owned = new Set(tables.filter(([, , body]) => /REFERENCES auth\.users|\bcreated_by\s+uuid/i.test(body))
      .map(([, table]) => table));
    for (const [, table, body] of tables) {
      if ([...body.matchAll(/NOT NULL\s+REFERENCES (?:public\.)?(\w+)\([^)]+\) ON DELETE CASCADE/gi)]
        .some(([, parent]) => owned.has(parent))) owned.add(table);
    }
    expect(new Set(PERSONAL_TABLES.flatMap(({ table, children = [] }) => [table, ...children]))).toEqual(owned);
  });

  it('collects the profile pause fields and pages through training sets', async () => {
    const profile = { id: 'alice', points_paused: true, pause_reason: 'user' };
    const firstPage = Array.from({ length: 500 }, (_, id) => ({ id }));
    from.mockImplementation((table: string) => ({
      select: () => ({ eq: () => ({ order: () => ({
        range: (start: number) => ({
          data: table === 'profiles' ? [profile] : table === 'training_sets' ? (start === 0 ? firstPage : [{ id: 500 }]) : [],
        }),
      }) }) }),
    }));
    const data = await collectMyData('alice');
    expect(data.profiles).toEqual([profile]);
    expect(data.training_sets).toHaveLength(501);
    expect(data.training_sessions).toEqual([]);
    expect(data.training_programs).toEqual([]);
  });

  it('propagates read failures to avoid silently downloading an incomplete export', async () => {
    const error = new Error('Offline');
    from.mockReturnValue({ select: () => ({ eq: () => ({ order: () => ({ range: () => ({ error }) }) }) }) });
    await expect(collectMyData('alice')).rejects.toThrow('Offline');
  });
});
