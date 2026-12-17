import { readFile, readdir } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
const migration = '20261222300000_0025_kostupplagg.sql';
const a = '00000000-0000-4000-8000-000000000251';
const b = '00000000-0000-4000-8000-000000000252';
const clear = { pregnant: false, breastfeeding: false, type1_diabetes: false, eating_disorder: false };
describe.skipIf(!process.env.PGLITE_MODULE)('0025 migration and owner RLS', () => {
  it.each([8, 24])('applies twice after 0001–%s and enforces safety', async (last) => {
    const path = process.env.PGLITE_MODULE!;
    const { PGlite } = await import(path);
    const { pg_trgm } = await import(path.replace(/index\.js$/, 'contrib/pg_trgm.js'));
    const db = new PGlite({ extensions: { pg_trgm } });
    try {
      await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
        CREATE SCHEMA auth; CREATE SCHEMA extensions; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text);
        CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
        GRANT USAGE ON SCHEMA public,auth,extensions TO anon,authenticated,service_role;
        CREATE SCHEMA storage; CREATE TABLE storage.buckets(id text PRIMARY KEY,name text NOT NULL,public boolean NOT NULL);
        CREATE TABLE storage.objects(bucket_id text REFERENCES storage.buckets(id));`);
      for (const file of (await readdir('supabase/migrations')).filter((name) => Number(name.match(/_(\d{4})_/)?.[1]) <= last).sort()) await db.exec(await readFile(`supabase/migrations/${file}`, 'utf8'));
      const sql = await readFile(`supabase/migrations/${migration}`, 'utf8');
      await db.exec(sql); await db.exec(sql);
      await db.query('INSERT INTO auth.users(id) VALUES ($1),($2)', [a, b]);
      await db.exec('GRANT SELECT, INSERT, UPDATE, DELETE ON profiles,user_goals TO authenticated; SET ROLE authenticated');
      await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [a]);
      await db.query("INSERT INTO profiles(id,date_of_birth,points_paused) VALUES ($1,'1990-01-01',false)", [a]);
      await db.query('INSERT INTO user_goals(user_id,calorie_target) VALUES ($1,1800)', [a]);
      expect((await db.query('SELECT tracking_mode,fasting_mode FROM user_goals')).rows).toEqual([{ tracking_mode: 'points', fasting_mode: 'none' }]);
      await expect(db.exec("UPDATE user_goals SET fasting_mode='16:8'")).rejects.toMatchObject({ code: '23514' });
      await db.query('UPDATE profiles SET nutrition_safety=$1::jsonb', [JSON.stringify(clear)]);
      await db.exec("UPDATE user_goals SET fasting_mode='16:8', tracking_mode='carbs',carb_level='strict'");
      for (const key of Object.keys(clear)) {
        await db.query('UPDATE profiles SET nutrition_safety=$1::jsonb', [JSON.stringify({ ...clear, [key]: true })]);
        expect((await db.query('SELECT fasting_mode,carb_level FROM user_goals')).rows).toEqual([{ fasting_mode: 'none', carb_level: 'moderate' }]);
        await expect(db.exec("UPDATE user_goals SET fasting_mode='5:2'")).rejects.toMatchObject({ code: '23514' });
        await expect(db.exec("UPDATE user_goals SET carb_level='strict'")).rejects.toMatchObject({ code: '23514' });
        await db.query('UPDATE profiles SET nutrition_safety=$1::jsonb', [JSON.stringify(clear)]);
        await db.exec("UPDATE user_goals SET fasting_mode='16:8',carb_level='strict'");
      }
      await db.exec("UPDATE profiles SET date_of_birth=current_date-interval '17 years'");
      await expect(db.exec("UPDATE user_goals SET fasting_mode='14:10'")).rejects.toMatchObject({ code: '23514' });
      await db.exec("UPDATE profiles SET date_of_birth='1990-01-01',points_paused=false");
      await db.exec("UPDATE user_goals SET fasting_mode='5:2',fasting_days=ARRAY[1,4]");
      for (const days of ['ARRAY[0,6]', 'ARRAY[1,1]', 'ARRAY[1,2]', 'ARRAY[1]', 'ARRAY[1,NULL]']) await expect(db.exec(`UPDATE user_goals SET fasting_days=${days}`)).rejects.toMatchObject({ code: '23514' });
      await expect(db.exec("UPDATE user_goals SET tracking_mode='invalid'")).rejects.toMatchObject({ code: '23514' });
      await expect(db.exec("UPDATE profiles SET nutrition_safety='{}'::jsonb")).rejects.toMatchObject({ code: '23514' });
      await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [b]);
      expect((await db.query('SELECT * FROM user_goals')).rows).toEqual([]);
      expect((await db.query('UPDATE user_goals SET fasting_mode=\'none\' RETURNING id')).rows).toEqual([]);
      expect((await db.query('SELECT nutrition_safety FROM profiles')).rows).toEqual([]);
      await expect(db.query('INSERT INTO user_goals(user_id) VALUES ($1)', [a])).rejects.toMatchObject({ code: '42501' });
      await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [a]);
      await db.exec("UPDATE profiles SET points_paused=true");
      await expect(db.exec("UPDATE user_goals SET fasting_mode='16:8'")).rejects.toMatchObject({ code: '23514' });
      await db.exec('RESET ROLE');
      expect((await db.query('SELECT calorie_target::int AS kcal FROM user_goals WHERE user_id=$1', [a])).rows).toEqual([{ kcal: 1800 }]);
      expect((await db.query("SELECT relrowsecurity FROM pg_class WHERE relname IN ('profiles','user_goals')")).rows.every((r: { relrowsecurity: boolean }) => r.relrowsecurity)).toBe(true);
    } finally { await db.close(); }
  }, 60000);
});
