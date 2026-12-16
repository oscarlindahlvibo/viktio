import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

assert.ok(process.argv[2], 'Ange katalogen med den tillfälliga PGlite-installationen.');
const require = createRequire(resolve(process.argv[2], 'package.json'));
const { PGlite } = require('@electric-sql/pglite');
const { pg_trgm } = require('@electric-sql/pglite/contrib/pg_trgm');
const directory = new URL('../../../supabase/migrations/', import.meta.url);
const migration = '20261218300000_0015_fas3_coach.sql';
const files = (await readdir(directory)).filter((file) => file.endsWith('.sql') && file < migration).sort();
const coach = await readFile(new URL(migration, directory), 'utf8');
const alice = '00000000-0000-4000-8000-000000000001';
const bob = '00000000-0000-4000-8000-000000000002';
const tables = ['coach_plans', 'coach_reflections', 'coach_feedback', 'coach_impressions'];

for (const baseline of [8, 12]) {
  const db = await PGlite.create({ extensions: { pg_trgm } });
  const sql = (query) => db.exec(query);
  const row = async (query) => (await db.query(query)).rows[0];
  const setUser = (user) => sql(`SET ROLE authenticated; SET request.jwt.claim.sub = '${user}'`);
  const reserve = async (event, id, day = 'current_date') => (await row(
    `SELECT reserve_coach_impression(${day}, '${event}', '${id}') AS reserved`)).reserved;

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
    for (const file of files.slice(0, baseline)) {
      await sql(await readFile(new URL(file, directory), 'utf8'));
      console.log(`Körde ${file}`);
    }

    // Match Supabase default grants before applying the coach migration.
    await sql(`
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL PRIVILEGES ON TABLES TO anon, authenticated, service_role;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;
      INSERT INTO auth.users (id) VALUES ('${alice}'), ('${bob}');
    `);
    await sql(coach);
    await setUser(alice);
    await sql(`
      INSERT INTO coach_plans (situation, action, reminder_selected) VALUES ('kväll', 'te och frukt', true);
      INSERT INTO coach_reflections (week_start, went_well, hard, next_try)
        VALUES ('2026-12-14', 'promenad', 'stress', 'vila');
      INSERT INTO coach_feedback (message_id, helped) VALUES ('S01', 'ja');
    `);
    assert.equal(await reserve('start', 'V01'), true);
    await sql('RESET ROLE');
    await sql(coach);

    await setUser(bob);
    for (const table of tables) {
      assert.equal((await row(`SELECT count(*)::int AS count FROM ${table}`)).count, 0);
    }
    await assert.rejects(sql(`INSERT INTO coach_plans(user_id,situation,action) VALUES ('${alice}','a','b')`), { code: '42501' });
    await assert.rejects(sql(`INSERT INTO coach_reflections(user_id,week_start,went_well,hard,next_try)
      VALUES ('${alice}','2026-12-21','a','b','c')`), { code: '42501' });
    await assert.rejects(sql(`INSERT INTO coach_feedback(user_id,message_id,helped) VALUES ('${alice}','R01','ja')`), { code: '42501' });
    await assert.rejects(sql(`INSERT INTO coach_impressions(user_id,local_day,event_kind,message_id)
      VALUES ('${bob}',current_date,'help','R01')`), { code: '42501' });
    assert.equal((await row("WITH changed AS (UPDATE coach_plans SET active = false RETURNING id) SELECT count(*)::int AS count FROM changed")).count, 0);
    assert.equal((await row("WITH changed AS (UPDATE coach_reflections SET hard = 'ändrat' RETURNING id) SELECT count(*)::int AS count FROM changed")).count, 0);
    assert.equal((await row("WITH deleted AS (DELETE FROM coach_plans RETURNING id) SELECT count(*)::int AS count FROM deleted")).count, 0);

    await sql(`
      INSERT INTO coach_plans (situation, action) VALUES ('morgon', 'vila');
      INSERT INTO coach_reflections (week_start, went_well, hard, next_try)
        VALUES ('2026-12-14', 'vatten', 'tid', 'plan');
      INSERT INTO coach_feedback (message_id, helped) VALUES ('R01', 'lite');
    `);
    assert.equal(await reserve('start', 'V01'), true);
    await setUser(alice);
    assert.equal((await row("SELECT reminder_selected FROM coach_plans")).reminder_selected, true);
    assert.equal((await row("SELECT helped FROM coach_feedback")).helped, 'ja');
    assert.equal((await row("SELECT went_well FROM coach_reflections")).went_well, 'promenad');
    assert.equal((await row("SELECT message_id FROM coach_impressions")).message_id, 'V01');
    await sql("UPDATE coach_plans SET active = false, reminder_selected = false");
    await sql("UPDATE coach_plans SET active = true");
    await assert.rejects(sql("UPDATE coach_plans SET active = false, reminder_selected = true"), { code: '23514' });
    await assert.rejects(sql("INSERT INTO coach_plans(situation,action) VALUES ('  ','b')"), { code: '23514' });
    await sql("INSERT INTO coach_plans (situation, action) SELECT 'om ' || n, 'så' FROM generate_series(1,4) n");
    await assert.rejects(sql("INSERT INTO coach_plans (situation,action) VALUES ('sjätte','plan')"), { code: '23514' });
    await sql("DELETE FROM coach_plans WHERE situation = 'om 4'");
    const planId = (await row("INSERT INTO coach_plans (situation,action) VALUES ('ny','plan') RETURNING id")).id;
    await sql(`INSERT INTO coach_plans (id,situation,action) VALUES ('${planId}','ny','plan')
      ON CONFLICT (id) DO UPDATE SET action = EXCLUDED.action`);
    assert.equal((await row('SELECT count(*)::int AS count FROM coach_plans')).count, 5);

    await assert.rejects(sql(`INSERT INTO coach_reflections (week_start,went_well,hard,next_try)
      VALUES ('2026-12-14','a','b','c')`), { code: '23505' });
    await assert.rejects(sql(`INSERT INTO coach_reflections (week_start,went_well,hard,next_try)
      VALUES ('2026-12-15','a','b','c')`), { code: '23514' });
    await sql(`INSERT INTO coach_reflections (week_start,went_well,hard,next_try)
      VALUES ('2026-12-14','a','b','c') ON CONFLICT (user_id,week_start) DO UPDATE SET next_try = EXCLUDED.next_try`);
    assert.equal((await row("SELECT next_try FROM coach_reflections")).next_try, 'c');
    await assert.rejects(sql("INSERT INTO coach_feedback (message_id,helped) VALUES ('R02','kanske')"), { code: '23514' });

    const feedbackId = (await row('SELECT id FROM coach_feedback')).id;
    await sql(`INSERT INTO coach_feedback (id,message_id,helped) VALUES ('${feedbackId}','S01','nej')
      ON CONFLICT (id) DO UPDATE SET helped = EXCLUDED.helped`);
    assert.deepEqual(await row('SELECT count(*)::int AS count, min(helped) AS helped FROM coach_feedback'), { count: 1, helped: 'nej' });

    assert.equal(await reserve('start', 'V04'), false);
    assert.equal(await reserve('help', 'V01'), false);
    assert.equal(await reserve('help', 'C01'), false);
    assert.equal(await reserve('return', 'R04'), true);
    assert.equal(await reserve('training', 'T09'), true);
    assert.equal(await reserve('help', 'S09'), false);
    await sql(`
      RESET ROLE;
      INSERT INTO coach_impressions (user_id, local_day, event_kind, message_id) VALUES
        ('${alice}',current_date - 13,'help','S09'), ('${alice}',current_date - 14,'help','S11');
    `);
    await setUser(alice);
    assert.equal(await reserve('help', 'S09', 'current_date + 1'), true);
    assert.equal(await reserve('help', 'S11', 'current_date - 1'), false);
    assert.equal(await reserve('help', 'S09', 'current_date - 2'), false);
    await setUser(bob);
    assert.equal(await reserve('help', 'R01', 'current_date - 1'), true);
    assert.equal(await reserve('help', 'R01'), false);
    await sql('RESET ROLE; SET ROLE anon');
    for (const table of tables) {
      await assert.rejects(sql(`SELECT * FROM ${table}`), { code: '42501' });
    }
    await assert.rejects(reserve('help', 'S09'), { code: '42501' });

    await sql(`RESET ROLE; DELETE FROM auth.users WHERE id = '${alice}'`);
    for (const table of tables) {
      assert.equal((await row(`SELECT count(*)::int AS count FROM ${table} WHERE user_id = '${alice}'`)).count, 0);
    }
    console.log(`Efter 0001–${String(baseline).padStart(4, '0')}: körde 0015 två gånger och verifierade coachdata, RLS och frekvensgränser.`);
  } finally {
    await db.close();
  }
}
