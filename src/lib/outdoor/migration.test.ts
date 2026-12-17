import { readFile, readdir } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const migration = '20261222100000_0023_utepass.sql';
const userA = '00000000-0000-4000-8000-000000000311';
const userB = '00000000-0000-4000-8000-000000000312';
const id = '00000000-0000-4000-8000-000000000313';
const badId = '00000000-0000-4000-8000-000000000314';
const baseSession = {
  id, activity_type: 'run', started_at: '2026-12-22T23:05:00Z', finished_at: '2026-12-22T23:20:00Z',
  moving_seconds: 732, distance_m: 2050, elevation_gain_m: 28, estimated_kcal: 147,
  splits: [{ kilometer: 1, seconds: 360 }, { kilometer: 2, seconds: 350 }],
  route: [[[18.01, 59.31], [18.02, 59.32]]],
};
const save = 'SELECT public.save_outdoor_session($1::jsonb, $2::date) AS id';
const localDate = '2026-12-23';

describe.skipIf(!process.env.PGLITE_MODULE)('migrering 0023', () => {
  it.each([8, 22])('fungerar två gånger efter migrering 0001–%s', async (last) => {
    const modulePath = process.env.PGLITE_MODULE!;
    const { PGlite } = await import(modulePath);
    const { pg_trgm } = await import(modulePath.replace(/index\.js$/, 'contrib/pg_trgm.js'));
    const db = new PGlite({ extensions: { pg_trgm } });
    try {
      await db.exec(`
        CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
        CREATE SCHEMA auth; CREATE SCHEMA extensions; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text);
        CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
          AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
        GRANT USAGE ON SCHEMA public,auth,extensions TO anon,authenticated,service_role;
        CREATE SCHEMA storage;
        CREATE TABLE storage.buckets(id text PRIMARY KEY, name text NOT NULL, public boolean NOT NULL);
        CREATE TABLE storage.objects(bucket_id text REFERENCES storage.buckets(id));
      `);
      const directory = 'supabase/migrations';
      for (const file of (await readdir(directory)).filter((name) => Number(name.match(/_(\d{4})_/)?.[1]) <= last).sort()) {
        await db.exec(await readFile(`${directory}/${file}`, 'utf8'));
      }
      await db.exec('GRANT SELECT, INSERT, UPDATE, DELETE ON public.activity_log TO authenticated');
      const sql = await readFile(`${directory}/${migration}`, 'utf8');
      await db.exec(sql);
      await db.exec(sql);
      await db.query('INSERT INTO auth.users(id) VALUES ($1), ($2)', [userA, userB]);

      await db.exec('SET ROLE anon');
      await expect(db.query(save, [baseSession, localDate])).rejects.toMatchObject({ code: '42501' });
      await expect(db.query('SELECT id FROM public.outdoor_sessions')).rejects.toMatchObject({ code: '42501' });

      await db.exec('RESET ROLE; SET ROLE authenticated');
      await expect(db.query(save, [baseSession, localDate])).rejects.toMatchObject({ code: '42501' });
      await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [userA]);
      const payload = { ...baseSession, user_id: userB };
      expect((await db.query(save, [payload, localDate])).rows).toEqual([{ id }]);
      expect((await db.query(save, [payload, localDate])).rows).toEqual([{ id }]);
      expect((await db.query('SELECT * FROM public.outdoor_sessions')).rows).toEqual([
        expect.objectContaining({ id, user_id: userA, splits: baseSession.splits, route: baseSession.route, moving_seconds: 732 }),
      ]);
      expect((await db.query('SELECT id, activity, duration_min, distance_km, estimated_kcal, bonus_points, source, logged_at::text FROM public.activity_log')).rows)
        .toEqual([{ id, activity: 'Löpning', duration_min: 12, distance_km: '2.050', estimated_kcal: '147',
          bonus_points: '0', source: 'outdoor', logged_at: localDate }]);

      await expect(db.query(save, [{ ...payload, id: badId, moving_seconds: 1200 }, localDate])).rejects.toMatchObject({ code: '23514' });
      await expect(db.query(save, [{ ...payload, id: badId, route: [Array.from({ length: 1001 }, () => [18, 59])] }, localDate]))
        .rejects.toMatchObject({ code: '22023' });
      expect((await db.query('SELECT id FROM public.activity_log')).rows).toEqual([{ id }]);
      await expect(db.query('DELETE FROM public.outdoor_sessions')).rejects.toMatchObject({ code: '42501' });

      await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [userB]);
      expect((await db.query('SELECT id FROM public.outdoor_sessions')).rows).toEqual([]);
      expect((await db.query('DELETE FROM public.activity_log WHERE id = $1 RETURNING id', [id])).rows).toEqual([]);
      await expect(db.query(save, [payload, localDate])).rejects.toMatchObject({ code: '23505' });

      await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [userA]);
      await db.query('DELETE FROM public.activity_log WHERE id = $1', [id]);
      expect((await db.query('SELECT id FROM public.outdoor_sessions')).rows).toEqual([]);
    } finally {
      await db.close();
    }
  }, 45000);
});
