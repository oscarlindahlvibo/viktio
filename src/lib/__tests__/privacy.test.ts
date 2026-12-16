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

  it('collects routine preferences, daily status and Kom igång state alongside training sets', async () => {
    const profile = { id: 'alice', points_paused: true, pause_reason: 'user', routine_keys: ['sleep', 'water'],
      routine_water_glasses: 4, routine_sleep_start: '23:30:00', routine_sleep_end: '00:30:00', weekly_movement_minutes: 20 };
    const plan = { user_id: 'alice', program_key: 'kom-igang', started_at: '2026-12-16T12:00:00Z', next_day: 112, starter_deferred_day: 112, starter_deferred_until: '2026-12-20' };
    const checkin = { id: 'day', user_id: 'alice', routine_sleep_done: true };
    const rows: Record<string, unknown[]> = { profiles: [profile], training_programs: [plan], daily_checkins: [checkin] };
    const firstPage = Array.from({ length: 500 }, (_, id) => ({ id }));
    from.mockImplementation((table: string) => ({
      select: () => ({ eq: () => ({ order: () => ({
        range: (start: number) => ({
          data: table === 'training_sets' ? (start === 0 ? firstPage : [{ id: 500 }]) : (rows[table] ?? []),
        }),
      }) }) }),
    }));
    const data = await collectMyData('alice');
    expect(data.profiles).toEqual([profile]);
    expect(data.training_sets).toHaveLength(501);
    expect(data.training_sessions).toEqual([]);
    expect(data.training_programs).toEqual([plan]);
    expect(data.daily_checkins).toEqual([checkin]);
    expect(data.kom_igang).toEqual({ week: 2, completed_sessions_this_week: 2, completed_program: false, deferred_until: '2026-12-20' });
  });

  it('exports plans, reflections, feedback and coach impressions for the requesting account', async () => {
    const rows = {
      coach_plans: [{ id: 'plan', situation: 'kväll', action: 'kvällsmål', reminder_selected: true }],
      coach_reflections: [{ id: 'week', week_start: '2026-12-14', next_try: 'vila' }],
      coach_feedback: [{ id: 'answer', message_id: 'S01', helped: 'lite' }],
      coach_impressions: [{ id: 'seen', message_id: 'S01', local_day: '2026-12-16' }],
    };
    from.mockImplementation((table: keyof typeof rows) => ({
      select: () => ({ eq: (owner: string, value: string) => {
        if (table in rows) {
          expect(owner).toBe('user_id');
          expect(value).toBe('alice');
        }
        return { order: () => ({ range: () => ({ data: rows[table] ?? [] }) }) };
      } }),
    }));
    expect(await collectMyData('alice')).toMatchObject(rows);
  });

  it('propagates read failures to avoid silently downloading an incomplete export', async () => {
    const error = new Error('Offline');
    from.mockReturnValue({ select: () => ({ eq: () => ({ order: () => ({ range: () => ({ error }) }) }) }) });
    await expect(collectMyData('alice')).rejects.toThrow('Offline');
  });
});
