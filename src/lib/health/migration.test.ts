import { readFile, readdir } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const owner = '00000000-0000-4000-8000-000000000271';
const other = '00000000-0000-4000-8000-000000000272';
const outdoorId = '00000000-0000-4000-8000-000000000273';
const date = '2026-12-17';
const start = '2026-12-16T23:00:00Z';
const end = '2026-12-17T23:00:00Z';
const sessionStart = '2026-12-17T09:00:00Z';
const sessionEnd = '2026-12-17T10:00:00Z';
const weights = [{ logged_at: '2026-12-17T07:00:00Z', weight_kg: 78 }];
const days = [{ date, start, end, steps: 12000, stepKcal: 200, energyKcal: 80 }];
const migration = '20261222500000_0027_halsa.sql';

describe.skipIf(!process.env.PGLITE_MODULE)('migrering 0027', () => {
  it.each([8, 24])('kör två gånger efter migrering 0001–%s', async (last) => {
    const module = process.env.PGLITE_MODULE!;
    const { PGlite } = await import(module);
    const { pg_trgm } = await import(module.replace(/index\.js$/, 'contrib/pg_trgm.js'));
    const db = await PGlite.create({ extensions: { pg_trgm } });
    try {
      await db.exec(`
        CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
        CREATE SCHEMA auth; CREATE SCHEMA extensions; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text);
        CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
          AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
        GRANT USAGE ON SCHEMA public,auth,extensions TO anon,authenticated,service_role;
        CREATE SCHEMA storage;
        CREATE TABLE storage.buckets(id text PRIMARY KEY, name text NOT NULL, public boolean NOT NULL);
        CREATE TABLE storage.objects(bucket_id text REFERENCES storage.buckets(id), name text);
        ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
      `);
      const directory = 'supabase/migrations';
      const files = (await readdir(directory)).filter((file) => Number(file.match(/_(\d{4})_/)?.[1]) <= last).sort();
      for (const file of [...files, migration, migration]) await db.exec(await readFile(`${directory}/${file}`, 'utf8'));

      await db.exec(`
        INSERT INTO auth.users(id) VALUES ('${owner}'), ('${other}');
        GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
        SET ROLE anon;
      `);
      const row = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows[0];
      const selectWindows = (user = owner) => row('SELECT health_session_windows($1, $2, $3) AS windows', [user, start, end]);
      const save = (windows: unknown, activity = days, measurements: { logged_at: string; weight_kg: number | null }[] = weights) => row(
        'SELECT save_health_import($1, $2, $3, $4, $5, $6) AS count',
        [owner, start, end, JSON.stringify(windows), JSON.stringify(activity), JSON.stringify(measurements)],
      );
      await expect(selectWindows()).rejects.toMatchObject({ code: '42501' });
      await expect(save([])).rejects.toMatchObject({ code: '42501' });

      await db.exec(`
        RESET ROLE; SET ROLE authenticated; SET request.jwt.claim.sub = '${owner}';
        INSERT INTO daily_checkins(date, sleep_hours, water_ml) VALUES ('${date}', 7.5, 800);
      `);
      expect(await selectWindows()).toEqual({ windows: [] });
      expect(await save([])).toEqual({ count: 1 });
      expect(await save([])).toEqual({ count: 0 });
      expect(await row('SELECT steps, sleep_hours, water_ml FROM daily_checkins')).toEqual({ steps: 12000, sleep_hours: '7.5', water_ml: 800 });
      expect(await row(`SELECT count(*)::int AS count, sum(bonus_points) AS bonus FROM activity_log WHERE source LIKE 'health%'`))
        .toEqual({ count: 2, bonus: '0' });
      await expect(save([], [{ ...days[0], steps: 13000 }], [{ logged_at: '2026-12-17T08:00:00Z', weight_kg: null }]))
        .rejects.toMatchObject({ code: '23502' });
      expect(await row('SELECT steps FROM daily_checkins')).toEqual({ steps: 12000 });

      if (last === 24) {
        await db.query('SELECT save_outdoor_session($1::jsonb, $2::date)', [
          JSON.stringify({
            id: outdoorId, activity_type: 'run', started_at: sessionStart, finished_at: sessionEnd,
            moving_seconds: 900, distance_m: 1500, estimated_kcal: 110, splits: [], route: [[[18.01, 59.31], [18.02, 59.32]]],
          }), date,
        ]);
      } else {
        await db.query('INSERT INTO training_sessions(name, started_at, finished_at) VALUES ($1, $2, $3)',
          ['Pass i Viktio', sessionStart, sessionEnd]);
      }
      expect(await row(`SELECT count(*)::int AS count FROM activity_log WHERE source LIKE 'health%'`)).toEqual({ count: 0 });
      await expect(save([])).rejects.toMatchObject({ code: '40001' });
      const { windows } = await selectWindows();
      expect(windows).toHaveLength(1);
      expect(await save(windows, [{ ...days[0], energyKcal: 0, stepKcal: 0 }])).toEqual({ count: 0 });

      await db.exec(`SET request.jwt.claim.sub = '${other}';`);
      expect(await row('SELECT count(*)::int AS count FROM weight_entries')).toEqual({ count: 0 });
      expect(await row('SELECT count(*)::int AS count FROM daily_checkins')).toEqual({ count: 0 });
      expect(await selectWindows(other)).toEqual({ windows: [] });
      await expect(selectWindows()).rejects.toMatchObject({ code: '42501' });
      await expect(save([])).rejects.toMatchObject({ code: '42501' });
    } finally {
      await db.close();
    }
  });
});
