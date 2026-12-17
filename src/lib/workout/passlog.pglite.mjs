import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

assert.ok(process.argv[2], 'Ange katalogen med den tillfälliga PGlite-installationen.');
const require = createRequire(resolve(process.argv[2], 'package.json'));
const { PGlite } = require('@electric-sql/pglite');
const { pg_trgm } = require('@electric-sql/pglite/contrib/pg_trgm');
const directory = new URL('../../../supabase/migrations/', import.meta.url);
const migrations = (await readdir(directory)).filter((file) => file.endsWith('.sql')).sort();
const passlog = '20261222200000_0024_passlogg.sql';
const user = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const id = '00000000-0000-4000-8000-000000000003';
const legacyId = '00000000-0000-4000-8000-000000000004';
const invalidId = '00000000-0000-4000-8000-000000000005';
const log = {
  version: 1, total_ms: 90000, active_ms: 25000, rest_ms: 60000, paused_ms: 5000,
  sets: [
    { exercise_index: 0, exercise_slug: 'knaboj', set_number: 1, started_at: '2026-03-02T18:00:01Z',
      finished_at: '2026-03-02T18:00:11Z', active_ms: 10000, rest_ms: 60000 },
    { exercise_index: 1, exercise_slug: 'plankan', set_number: 1, started_at: '2026-03-02T18:01:14Z',
      finished_at: '2026-03-02T18:01:29Z', active_ms: 15000, rest_ms: 0 },
  ],
};
const payload = {
  id, name: 'Pass A', program_key: 'home-start', program_day: 0, next_program_day: 1,
  started_at: '2026-03-02T18:00:00Z', finished_at: '2026-03-02T18:01:30Z', logged_at: '2026-03-02',
  active_seconds: 25, paused_seconds: 65, estimated_kcal: 9, bonus_points: 0, completed_as_planned: true,
  timing_log: log,
  sets: [
    { exercise_slug: 'knaboj', exercise_name: 'Knäböj', set_number: 1, reps: 10, weight_kg: 15 },
    { exercise_slug: 'plankan', exercise_name: 'Plankan', set_number: 1, duration_sec: 15 },
  ],
};

async function verify(files) {
  const db = await PGlite.create({ extensions: { pg_trgm } });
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
    for (const file of [...files, passlog, passlog]) {
      await db.exec(await readFile(new URL(file, directory), 'utf8'));
      console.log(`Körde ${file}`);
    }

    await db.exec(`
      INSERT INTO auth.users VALUES ('${user}'), ('${other}');
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
      SET ROLE authenticated;
      SET request.jwt.claim.sub = '${user}';
      INSERT INTO training_programs (program_key, next_day, started_at)
        VALUES ('home-start', 0, '2026-03-01');
    `);
    const row = async (sql, params = []) => (await db.query(sql, params)).rows[0];
    const save = async (session) => (await row('SELECT save_training_session($1::jsonb) AS receipt', [JSON.stringify(session)])).receipt;
    const receipt = await save(payload);
    assert.equal(receipt.id, id);
    assert.deepEqual(await save({ id }), receipt);
    assert.deepEqual((await row('SELECT timing_log FROM training_sessions WHERE id = $1', [id])).timing_log, log);
    assert.equal((await row('SELECT next_day FROM training_programs')).next_day, 1);

    await assert.rejects(save({ ...payload, id: invalidId, timing_log: { ...log, total_ms: 1 } }), { code: '23514' });
    await assert.rejects(save({ ...payload, id: invalidId, timing_log: { ...log, sets: [] } }), { code: '22023' });
    await assert.rejects(save({ ...payload, id: invalidId, sets: [payload.sets[0], { ...payload.sets[1], reps: 1 }] }),
      { code: '22023' });
    assert.deepEqual(await row(`SELECT (SELECT count(*)::int FROM training_sessions) AS sessions,
      (SELECT count(*)::int FROM training_sets) AS sets, (SELECT count(*)::int FROM activity_log) AS activities`),
    { sessions: 1, sets: 2, activities: 1 });

    await save({ ...payload, id: legacyId, timing_log: undefined });
    assert.equal((await row('SELECT timing_log FROM training_sessions WHERE id = $1', [legacyId])).timing_log, null);

    await db.exec(`SET request.jwt.claim.sub = '${other}';`);
    assert.equal(await row('SELECT timing_log FROM training_sessions WHERE id = $1', [id]), undefined);
    await assert.rejects(save(payload), { code: '23505' });
    await db.exec('RESET ROLE; SET ROLE anon;');
    await assert.rejects(save(payload), { code: '42501' });
    console.log('Tidslogg, omförsök, atomär rollback, RLS och äldre klient godkända.');
  } finally {
    await db.close();
  }
}

await verify(migrations.filter((file) => file < passlog));
await verify(migrations.slice(0, 8));
