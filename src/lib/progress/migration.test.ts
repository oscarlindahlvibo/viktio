import { readFile, readdir } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const migration = '20261222400000_0026_kroppsmatt.sql';
const userA = '00000000-0000-4000-8000-000000000621';
const userB = '00000000-0000-4000-8000-000000000622';

describe.skipIf(!process.env.PGLITE_MODULE)('migrering 0026', () => {
  it.each([8, 24])('körs om med ägarskydd efter migrering 0001–%s', async (last) => {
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
      const sql = await readFile(`${directory}/${migration}`, 'utf8');
      await db.exec(sql);
      await db.query('INSERT INTO auth.users(id) VALUES ($1), ($2)', [userA, userB]);
      await db.exec('SET ROLE anon');
      await expect(db.query('SELECT id FROM public.body_measurements')).rejects.toMatchObject({ code: '42501' });
      await expect(db.query("INSERT INTO public.body_measurements(kind, value_cm) VALUES ('waist', 90)"))
        .rejects.toMatchObject({ code: '42501' });

      await db.exec('RESET ROLE; SET ROLE authenticated');
      const setUser = (id: string) => db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [id]);
      await setUser(userA);
      const table = 'public.body_measurements';
      const insert = `INSERT INTO ${table}(kind, value_cm) VALUES ($1, $2) RETURNING id, user_id, value_cm`;
      const first = (await db.query(insert, ['waist', 92.4])).rows[0];
      expect(first).toMatchObject({ user_id: userA, value_cm: '92.4' });
      await expect(db.query(`INSERT INTO ${table}(user_id,kind,value_cm) VALUES ($1,'waist',77)`, [userB]))
        .rejects.toMatchObject({ code: '42501' });
      for (const [kind, value] of [['waist', 0], ['hip', 501], ['hip', 'NaN'], ['hip', 'Infinity'], ['unknown', 70]]) {
        await expect(db.query(insert, [kind, value])).rejects.toMatchObject({ code: '23514' });
      }
      await expect(db.query(`UPDATE ${table} SET user_id = $1`, [userB])).rejects.toMatchObject({ code: '42501' });
      expect((await db.query(`UPDATE ${table} SET value_cm = 92 RETURNING value_cm`)).rows).toEqual([{ value_cm: '92' }]);

      await setUser(userB);
      expect((await db.query(`SELECT * FROM ${table}`)).rows).toEqual([]);
      expect((await db.query(`UPDATE ${table} SET value_cm = 80 RETURNING id`)).rows).toEqual([]);
      expect((await db.query(`DELETE FROM ${table} RETURNING id`)).rows).toEqual([]);
      await db.query(insert, ['hip', 101]);

      await db.exec('RESET ROLE');
      await db.exec(sql);
      await db.exec('SET ROLE authenticated');
      await setUser(userA);
      expect((await db.query(`SELECT kind,value_cm FROM ${table} WHERE user_id = $1 ORDER BY id`, [userA])).rows)
        .toEqual([{ kind: 'waist', value_cm: '92' }]);
      expect((await db.query(`DELETE FROM ${table} RETURNING user_id`)).rows).toEqual([{ user_id: userA }]);

      await db.exec('RESET ROLE');
      await db.query('DELETE FROM auth.users WHERE id = $1', [userB]);
      expect((await db.query(`SELECT id FROM ${table}`)).rows).toEqual([]);
    } finally {
      await db.close();
    }
  }, 45000);
});
