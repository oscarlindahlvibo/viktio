import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

assert.ok(process.argv[2], 'Ange katalogen med den tillfälliga PGlite-installationen.');
const require = createRequire(resolve(process.argv[2], 'package.json'));
const { PGlite } = require('@electric-sql/pglite');
const { pg_trgm } = require('@electric-sql/pglite/contrib/pg_trgm');

const directory = new URL('../../../supabase/migrations/', import.meta.url);
const migration = '20261217300000_0012_fas2_rorelse.sql';
const files = (await readdir(directory)).filter((file) => file.endsWith('.sql') && Number(file.match(/_(\d{4})_/)?.[1]) < 17).sort();
const movement = await readFile(new URL(migration, directory), 'utf8');
const owner = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const id = '00000000-0000-4000-8000-000000000003';
const date = '2026-12-16';

for (const fromPhaseOne of [false, true]) {
  const db = await PGlite.create({ extensions: { pg_trgm } });
  const sql = (query) => db.exec(query);
  const row = async (query, params = []) => (await db.query(query, params)).rows[0];
  const setUser = (user) => sql(`SET ROLE authenticated; SET request.jwt.claim.sub = '${user}'`);
  try {
    await sql(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role;
      CREATE SCHEMA auth;
      CREATE SCHEMA extensions;
      CREATE TABLE auth.users (id uuid PRIMARY KEY);
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
        AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      GRANT USAGE ON SCHEMA public, auth, extensions TO authenticated, anon;
    `);
    for (const file of files) {
      if (file === migration || (!fromPhaseOne && !/_000[1-8]_/.test(file))) continue;
      await sql(await readFile(new URL(file, directory), 'utf8'));
      console.log(`Körde ${file}`);
    }

    await sql(`
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
      INSERT INTO auth.users (id) VALUES ('${owner}'), ('${other}');
      INSERT INTO profiles (id, date_of_birth) VALUES ('${owner}', '1985-01-01'), ('${other}', '1985-01-01');
      INSERT INTO daily_checkins (user_id, date, water_ml) VALUES ('${owner}', '${date}', 500);
      INSERT INTO training_programs (user_id, program_key) VALUES ('${owner}', 'home-start');
      INSERT INTO activity_log (user_id, activity, duration_min, bonus_points, logged_at)
        VALUES ('${owner}', 'Äldre promenad', 20, 5, '${date}');
    `);
    await sql(movement);
    await setUser(owner);
    assert.deepEqual((await row('SELECT routine_keys FROM profiles')).routine_keys, []);
    assert.deepEqual(await row('SELECT water_ml, routine_walk_done FROM daily_checkins'), { water_ml: 500, routine_walk_done: false });
    assert.equal((await row('SELECT program_key FROM training_programs')).program_key, 'home-start');

    await sql(`
      UPDATE profiles SET routine_keys = ARRAY['sleep', 'water'], routine_water_glasses = 4,
        routine_sleep_start = '23:30', routine_sleep_end = '00:30', weekly_movement_minutes = 20;
      UPDATE daily_checkins SET routine_vegetables_done = true, routine_walk_done = true, routine_sleep_done = true;
      UPDATE training_programs SET program_key = 'kom-igang', starter_deferred_until = '${date}', starter_deferred_day = 0,
        started_at = '${date}T10:00:00Z';
    `);
    await assert.rejects(sql("UPDATE profiles SET routine_keys = ARRAY['water','walk','sleep','food','vegetables','other']"), { code: '23514' });
    await assert.rejects(sql('UPDATE profiles SET weekly_movement_minutes = 0'), { code: '23514' });
    await sql('RESET ROLE');
    await sql(movement);
    await setUser(owner);
    assert.deepEqual(await row('SELECT routine_keys, routine_water_glasses, routine_sleep_start, routine_sleep_end, weekly_movement_minutes FROM profiles'), {
      routine_keys: ['sleep', 'water'], routine_water_glasses: 4, routine_sleep_start: '23:30:00', routine_sleep_end: '00:30:00', weekly_movement_minutes: 20,
    });
    assert.deepEqual(await row('SELECT routine_vegetables_done, routine_walk_done, routine_sleep_done FROM daily_checkins'), {
      routine_vegetables_done: true, routine_walk_done: true, routine_sleep_done: true,
    });
    assert.deepEqual(await row('SELECT program_key, starter_deferred_until::text, starter_deferred_day FROM training_programs'), {
      program_key: 'kom-igang', starter_deferred_until: date, starter_deferred_day: 0,
    });
    assert.equal(Number((await row('SELECT bonus_points FROM activity_log')).bonus_points), 5);

    if (fromPhaseOne) {
      const payload = {
        id, name: 'Kom igång · Sittande rörelse', program_key: 'kom-igang', program_day: 0, next_program_day: 1,
        started_at: `${date}T11:00:00Z`, finished_at: `${date}T11:03:00Z`, logged_at: date,
        active_seconds: 180, paused_seconds: 0, estimated_kcal: 9, bonus_points: 0, completed_as_planned: true,
        sets: [{ exercise_slug: 'sittande-rorelse', exercise_name: 'Sittande rörelse', set_number: 1, duration_sec: 180 }],
      };
      const save = async (session = payload) => (await row('SELECT save_training_session($1::jsonb) AS receipt', [JSON.stringify(session)])).receipt;
      const receipt = await save();
      assert.equal(receipt.id, id);
      assert.equal(receipt.points, 0);
      assert.equal(receipt.minutes, 3);
      assert.deepEqual(await save(), receipt);
      assert.deepEqual(await row('SELECT next_day, starter_deferred_day FROM training_programs'), { next_day: 1, starter_deferred_day: 0 });
      assert.equal((await row('SELECT count(*)::int AS n FROM activity_log WHERE source = $1', ['training'])).n, 1);
      const stopped = await save({ ...payload, id: '00000000-0000-4000-8000-000000000004',
        program_day: 1, next_program_day: 1, completed_as_planned: false });
      assert.equal(stopped.points, 0);
      assert.equal((await row('SELECT next_day FROM training_programs')).next_day, 1);
    }

    await setUser(other);
    assert.equal(await row('SELECT routine_keys FROM profiles WHERE id = $1', [owner]), undefined);
    assert.equal(await row('UPDATE profiles SET routine_keys = ARRAY[]::text[] WHERE id = $1 RETURNING id', [owner]), undefined);
    assert.equal(await row('SELECT * FROM daily_checkins'), undefined);
    assert.equal(await row('SELECT * FROM training_programs'), undefined);
    assert.equal(await row('UPDATE training_programs SET starter_deferred_day = 9 RETURNING user_id'), undefined);
    await assert.rejects(db.query('INSERT INTO daily_checkins (user_id, date, routine_walk_done) VALUES ($1, $2, true)', [owner, '2026-12-17']), { code: '42501' });
    await assert.rejects(db.query("INSERT INTO training_programs (user_id, program_key) VALUES ($1, 'kom-igang')", [owner]), { code: '42501' });
    console.log(`0012 kördes två gånger ${fromPhaseOne ? 'efter alla föregående migrationer' : 'efter 0001–0008'}. Rutinval, dagsstatus, programläge, bevarade rader och ägarpolicyer verifierades.`);
  } finally {
    await db.close();
  }
}
