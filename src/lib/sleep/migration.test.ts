import { readFile, readdir } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
const owner = '00000000-0000-4000-8000-000000000301', other = '00000000-0000-4000-8000-000000000302';
describe.skipIf(!process.env.PGLITE_MODULE)('0030 sömn i PGlite', () => {
  it.each([8, 29])('alla migreringar 0001–%s i ordning och 0030 två gånger', async (last) => {
    const module = process.env.PGLITE_MODULE!;
    const { PGlite } = await import(module);
    const { pg_trgm } = await import(module.replace(/index\.js$/, 'contrib/pg_trgm.js'));
    const db = await PGlite.create({ extensions: { pg_trgm } });
    try {
      await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
        CREATE SCHEMA auth; CREATE SCHEMA extensions; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text);
        CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
        GRANT USAGE ON SCHEMA public,auth,extensions TO anon,authenticated,service_role;
        CREATE SCHEMA storage; CREATE TABLE storage.buckets(id text PRIMARY KEY,name text NOT NULL,public boolean NOT NULL,file_size_limit bigint,allowed_mime_types text[]);
        CREATE TABLE storage.objects(bucket_id text REFERENCES storage.buckets(id),name text); ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
        CREATE FUNCTION storage.foldername(text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT string_to_array($1,'/') $$;`);
      const files = (await readdir('supabase/migrations')).filter(f => Number(f.match(/_(\d{4})_/)?.[1]) <= last).sort();
      for (const f of [...files, '20261224100000_0030_somn.sql', '20261224100000_0030_somn.sql']) await db.exec(await readFile(`supabase/migrations/${f}`, 'utf8'));
      await db.exec(`INSERT INTO auth.users(id) VALUES ('${owner}'),('${other}'); GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
        SET ROLE authenticated; SET request.jwt.claim.sub = '${owner}';
        INSERT INTO daily_checkins(date,sleep_hours,water_ml) VALUES ('2026-12-18',6.5,750),('2026-12-19',0,0),('2026-12-22',NULL,1000);`);
      const insert = (date: string, user = owner, complete = true, sleep = 420) => db.query(`INSERT INTO sleep_sessions(user_id,started_at,ended_at,wake_date,time_in_bed_min,sleep_min,stages,completed)
        VALUES ($1,'2026-12-17T22:00:00Z','2026-12-18T06:00:00Z',$2,480,$3,'[{"at":0,"duration":28800000,"phase":"light"}]',$4) RETURNING id`, [user, date, sleep, complete]);
      await insert('2026-12-18'); await insert('2026-12-19');
      const partial = await insert('2026-12-20', owner, false);
      expect((await db.query(`SELECT sleep_hours,water_ml FROM daily_checkins WHERE date='2026-12-18'`)).rows).toEqual([{ sleep_hours: '6.5', water_ml: 750 }]);
      expect((await db.query(`SELECT sleep_hours FROM daily_checkins WHERE date='2026-12-19'`)).rows[0].sleep_hours).toBe('0');
      expect((await db.query(`SELECT * FROM daily_checkins WHERE date='2026-12-20'`)).rows).toHaveLength(0);
      await db.query('UPDATE sleep_sessions SET completed=true WHERE id=$1', [partial.rows[0].id]);
      expect(Number((await db.query(`SELECT sleep_hours FROM daily_checkins WHERE date='2026-12-20'`)).rows[0].sleep_hours)).toBe(7);
      await insert('2026-12-21', owner, true, 0);
      await insert('2026-12-22');
      expect((await db.query(`SELECT sleep_hours,water_ml FROM daily_checkins WHERE date='2026-12-22'`)).rows).toEqual([{ sleep_hours: '7.00', water_ml: 1000 }]);
      await expect(insert('2026-12-22', other)).rejects.toMatchObject({ code: '42501' });
      await expect(insert('2026-12-22', owner, true, 500)).rejects.toMatchObject({ code: '23514' });
      await db.exec(`SET request.jwt.claim.sub='${other}'`);
      expect((await db.query('SELECT * FROM sleep_sessions')).rows).toHaveLength(0);
      expect((await db.query(`UPDATE sleep_sessions SET quality=100 RETURNING id`)).rows).toHaveLength(0);
      expect((await db.query(`DELETE FROM sleep_sessions RETURNING id`)).rows).toHaveLength(0);
      await db.exec('SET ROLE anon'); await expect(db.query('SELECT * FROM sleep_sessions')).rejects.toMatchObject({ code: '42501' });
    } finally { await db.close(); }
  }, 30000);
});
