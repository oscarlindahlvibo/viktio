import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

// Pass the directory where @electric-sql/pglite was installed outside the worktree.
assert.ok(process.argv[2], 'Ange katalogen med den tillfälliga PGlite-installationen.');
const require = createRequire(resolve(process.argv[2], 'package.json'));
const { PGlite } = require('@electric-sql/pglite');
const { pg_trgm } = require('@electric-sql/pglite/contrib/pg_trgm');

const directory = new URL('../../../supabase/migrations/', import.meta.url);
const migrations = (await readdir(directory)).filter((file) => file.endsWith('.sql')).sort();
const safetyMigration = '20261216300000_0010_fas1_safety_training.sql';
const db = await PGlite.create({ extensions: { pg_trgm } });

const adult = '00000000-0000-4000-8000-000000000001';
const minor = '00000000-0000-4000-8000-000000000002';
const missing = '00000000-0000-4000-8000-000000000003';
const sessionId = '00000000-0000-4000-8000-000000000004';
const failedSetId = '00000000-0000-4000-8000-000000000005';
const failedProgramId = '00000000-0000-4000-8000-000000000006';
const recordSessionId = '00000000-0000-4000-8000-000000000007';
const swedishDate = "(statement_timestamp() AT TIME ZONE 'Europe/Stockholm')::date";
const exactly18 = `(${swedishDate} - interval '18 years')::date`;
const almost18 = `(${exactly18} + 1)`;

const row = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const readProfile = (id) => row('SELECT points_paused, pause_reason FROM profiles WHERE id = $1', [id]);
const save = async (payload) => (await row('SELECT save_training_session($1::jsonb) AS receipt', [JSON.stringify(payload)])).receipt;
const counts = () => row(`
  SELECT (SELECT count(*)::int FROM training_sessions) AS sessions,
         (SELECT count(*)::int FROM training_sets) AS sets,
         (SELECT count(*)::int FROM activity_log) AS activities,
         (SELECT next_day FROM training_programs) AS next_day
`);

try {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE SCHEMA extensions;
    CREATE SCHEMA storage;
    CREATE TABLE storage.buckets (id text PRIMARY KEY, name text NOT NULL, public boolean NOT NULL);
    CREATE TABLE storage.objects (bucket_id text NOT NULL REFERENCES storage.buckets(id), name text NOT NULL);
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
      AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA public, auth, extensions TO authenticated, anon;
  `);

  async function apply(file) {
    await db.exec(await readFile(new URL(file, directory), 'utf8'));
    console.log(`Körde ${file}`);
  }
  for (const file of migrations) {
    if (file === safetyMigration) {
      await db.exec(`
        INSERT INTO auth.users (id) VALUES ('${adult}'), ('${minor}'), ('${missing}');
        INSERT INTO profiles (id) VALUES ('${missing}');
        INSERT INTO user_goals (user_id, calorie_target) VALUES ('${adult}', 1200);
      `);
    }
    await apply(file);
  }
  await apply(safetyMigration);
  assert.deepEqual(await readProfile(missing), { points_paused: true, pause_reason: 'age' });
  assert.deepEqual(await row('SELECT calorie_target::int, daily_points_budget::int, weekly_points_pool::int FROM user_goals WHERE user_id = $1', [adult]),
    { calorie_target: 1500, daily_points_budget: 34, weekly_points_pool: 14 });

  await db.exec(`
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
    SET ROLE authenticated;
    SET request.jwt.claim.sub = '${minor}';
    INSERT INTO profiles (id, date_of_birth, points_paused)
      VALUES ('${minor}', ${almost18}, false);
  `);
  assert.deepEqual(await readProfile(minor), { points_paused: true, pause_reason: 'age' });
  await db.exec(`UPDATE profiles SET points_paused = false, pause_reason = NULL WHERE id = '${minor}';`);
  assert.deepEqual(await readProfile(minor), { points_paused: true, pause_reason: 'age' });
  await db.exec(`UPDATE profiles SET date_of_birth = ${exactly18} WHERE id = '${minor}';`);
  assert.deepEqual(await readProfile(minor), { points_paused: false, pause_reason: null });
  await db.exec(`UPDATE profiles SET points_paused = true, pause_reason = 'user' WHERE id = '${minor}';`);
  assert.deepEqual(await readProfile(minor), { points_paused: true, pause_reason: 'user' });
  await db.exec(`UPDATE profiles SET date_of_birth = NULL, points_paused = false WHERE id = '${minor}';`);
  assert.deepEqual(await readProfile(minor), { points_paused: true, pause_reason: 'age' });

  await db.exec(`
    SET request.jwt.claim.sub = '${adult}';
    INSERT INTO profiles (id, date_of_birth) VALUES ('${adult}', ${exactly18});
    INSERT INTO training_programs (program_key, next_day, started_at)
      VALUES ('home-start', 0, '2026-03-01');
  `);
  assert.deepEqual(await readProfile(adult), { points_paused: false, pause_reason: null });
  console.log('Ålderstrigger, befintlig profil, manuell paus och energigolv godkända.');

  const payload = {
    id: sessionId, name: 'Pass A', program_key: 'home-start', program_day: 0, next_program_day: 1,
    started_at: '2026-03-02T18:00:00Z', finished_at: '2026-03-02T18:10:00Z', logged_at: '2026-03-02',
    active_seconds: 480, paused_seconds: 120, estimated_kcal: 42, bonus_points: 1, completed_as_planned: true,
    sets: [{ exercise_slug: 'knaboj', exercise_name: 'Knäböj', set_number: 1, reps: 12, weight_kg: 20 }],
  };

  const receipt = await save(payload);
  assert.deepEqual(receipt, { id: sessionId, minutes: 8, kcal: 42, points: 1, records: [] });
  assert.deepEqual(await row('SELECT active_seconds, paused_seconds, completed_as_planned FROM training_sessions WHERE id = $1', [sessionId]),
    { active_seconds: 480, paused_seconds: 120, completed_as_planned: true });
  assert.deepEqual(await counts(), { sessions: 1, sets: 1, activities: 1, next_day: 1 });

  assert.deepEqual(await save({ ...payload, estimated_kcal: 10, sets: [] }), receipt);
  assert.deepEqual(await counts(), { sessions: 1, sets: 1, activities: 1, next_day: 1 });

  const dayB = { ...payload, program_day: 1, next_program_day: 0 };
  await assert.rejects(save({ ...dayB, id: failedSetId, sets: [...payload.sets, { ...payload.sets[0], exercise_slug: null }] }),
    { code: '23502' });
  assert.deepEqual(await counts(), { sessions: 1, sets: 1, activities: 1, next_day: 1 });

  await assert.rejects(save({ ...dayB, id: failedSetId, sets: [{ ...payload.sets[0], reps: -1 }] }),
    { code: '22023' });
  assert.deepEqual(await counts(), { sessions: 1, sets: 1, activities: 1, next_day: 1 });

  await assert.rejects(save({ ...dayB, id: failedProgramId, next_program_day: null }), { code: '23502' });
  assert.deepEqual(await counts(), { sessions: 1, sets: 1, activities: 1, next_day: 1 });

  const recordReceipt = await save({ ...dayB, id: recordSessionId, sets: [{ ...payload.sets[0], weight_kg: 24 }] });
  assert.deepEqual(recordReceipt.records, ['Knäböj']);
  assert.deepEqual(await counts(), { sessions: 2, sets: 2, activities: 2, next_day: 0 });
  assert.deepEqual(await save({ id: recordSessionId }), recordReceipt);
  assert.deepEqual(await counts(), { sessions: 2, sets: 2, activities: 2, next_day: 0 });

  await db.exec(`SET request.jwt.claim.sub = '${minor}';`);
  await assert.rejects(save(payload), { code: '23505' });
  assert.deepEqual(await counts(), { sessions: 0, sets: 0, activities: 0, next_day: null });
  await db.exec('RESET ROLE; SET ROLE anon;');
  await assert.rejects(save(payload), { code: '42501' });

  console.log('Atomär sparning, omförsök, set- och programfel, rekord och åtkomstkontroll godkända.');
} finally {
  await db.close();
}
