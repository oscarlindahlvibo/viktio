import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

assert.ok(process.argv[2], 'Ange katalogen med PGlite installerat utanför worktree.');
const require = createRequire(resolve(process.argv[2], 'package.json'));
const { PGlite } = require('@electric-sql/pglite');
const { pg_trgm } = require('@electric-sql/pglite/contrib/pg_trgm');

const directory = new URL('../../supabase/migrations/', import.meta.url);
const dataDirectory = new URL('../../data/exercises/', import.meta.url);
const before = (await readdir(directory)).filter((file) => file.endsWith('.sql') && /_00(?:0[1-9]|1[0-6])_/.test(file)).sort();
assert.equal(before.length, 16);
const migration = await readFile(new URL('20261220200000_0018_ovningar.sql', directory), 'utf8');
const files = (await readdir(dataDirectory)).filter((file) => file.endsWith('.json')).sort();
const catalog = await Promise.all(files.map(async (file) => JSON.parse(await readFile(new URL(file, dataDirectory), 'utf8'))));

const setup = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role BYPASSRLS;
  CREATE SCHEMA auth;
  CREATE SCHEMA extensions;
  CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
    AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  GRANT USAGE ON SCHEMA public, auth, extensions TO anon, authenticated, service_role;
  CREATE SCHEMA storage;
  CREATE TABLE storage.buckets (id text PRIMARY KEY, name text NOT NULL, public boolean NOT NULL);
  CREATE TABLE storage.objects (bucket_id text NOT NULL REFERENCES storage.buckets(id), name text NOT NULL, PRIMARY KEY (bucket_id, name));
  ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
  GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;
  GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO anon, authenticated, service_role;
`;

const historicalUser = '00000000-0000-4000-8000-000000000001';
for (const baseline of [8, 16]) {
  const db = await PGlite.create({ extensions: { pg_trgm } });
  try {
    await db.exec(setup);
    for (const file of before.slice(0, baseline)) await db.exec(await readFile(new URL(file, directory), 'utf8'));

    const legacy = (await db.query('SELECT id, slug FROM exercises ORDER BY slug')).rows;
    assert.equal(legacy.length, 42);
    await db.exec(`
      INSERT INTO auth.users (id) VALUES ('${historicalUser}');
      INSERT INTO workout_sessions (user_id, exercise_id, exercise_name)
        SELECT '${historicalUser}', id, name FROM exercises WHERE slug = 'knaboj';
      INSERT INTO exercises (slug, name, category) VALUES ('lokal-ovning', 'Lokal övning', 'strength');
      INSERT INTO storage.buckets VALUES ('annan', 'annan', false);
      CREATE POLICY unrelated_bucket_policy ON storage.objects FOR ALL TO anon, authenticated
        USING (true) WITH CHECK (true);
    `);

    if (baseline === 16) await db.exec("INSERT INTO storage.buckets VALUES ('media', 'media', true);");

    for (let run = 1; run <= 2; run++) {
      await db.exec(migration);
      const old = await db.query('SELECT id, slug FROM exercises WHERE slug = ANY($1::text[]) ORDER BY slug',
        [legacy.map(({ slug }) => slug)]);
      assert.deepEqual(old.rows, legacy);
      assert.deepEqual((await db.query('SELECT exercise_id FROM workout_sessions')).rows,
        [{ exercise_id: legacy.find(({ slug }) => slug === 'knaboj').id }]);
      const rows = (await db.query('SELECT * FROM exercises')).rows;
      assert.equal(rows.length, catalog.length + 1);
      const bySlug = new Map(rows.map((item) => [item.slug, item]));
      assert.equal(bySlug.get('lokal-ovning').name, 'Lokal övning');
      for (const exercise of catalog) {
        const { met_code, source_exercise_id, ...seed } = exercise;
        const row = bySlug.get(seed.slug);
        assert.ok(row, seed.slug);
        for (const [key, value] of Object.entries({
          ...seed, equipment: seed.equipment.join(' / '), met: seed.met === null ? null : String(seed.met),
        })) {
          assert.deepEqual(row[key], value, `${seed.slug}.${key}`);
        }
      }
      assert.deepEqual((await db.query("SELECT name, public FROM storage.buckets WHERE id = 'media'")).rows,
        [{ name: 'media', public: true }]);
      console.log(`0001–${String(baseline).padStart(4, '0')} + 0018 körning ${run}: ${catalog.length} övningar, 42 ursprungliga id:n, historik och bucket verifierade.`);
    }

    // Ge de två rollerna PostgRESTs vanliga läsrätt på exercises.
    await db.exec('GRANT SELECT ON public.exercises TO anon, authenticated;');
    await db.exec("SET ROLE service_role; INSERT INTO storage.objects VALUES ('media', 'test');");
    await db.exec("UPDATE storage.objects SET name = 'mediaobjekt' WHERE name = 'test'; RESET ROLE;");

    for (const role of ['anon', 'authenticated']) {
      await db.exec(`SET ROLE ${role};`);
      assert.equal((await db.query("SELECT * FROM public.exercises WHERE slug = 'knaboj'")).rows.length, 1);
      assert.equal((await db.query("SELECT * FROM storage.objects WHERE bucket_id = 'media'")).rows.length, 1);
      await assert.rejects(db.exec("INSERT INTO storage.objects VALUES ('media', 'otillaten')"), { code: '42501' });
      await db.exec("INSERT INTO storage.objects VALUES ('annan', 'tillaten')");
      await assert.rejects(db.exec("UPDATE storage.objects SET bucket_id = 'media' WHERE bucket_id = 'annan'"), { code: '42501' });
      assert.equal((await db.query("UPDATE storage.objects SET name = 'otillaten' WHERE bucket_id = 'media' RETURNING name")).rows.length, 0);
      assert.equal((await db.query("DELETE FROM storage.objects WHERE bucket_id = 'media' RETURNING name")).rows.length, 0);
      assert.equal((await db.query("DELETE FROM storage.objects WHERE bucket_id = 'annan' RETURNING name")).rows.length, 1);
      await db.exec('RESET ROLE;');
    }

    await db.exec('SET ROLE service_role;');
    assert.equal((await db.query("DELETE FROM storage.objects WHERE bucket_id = 'media' RETURNING name")).rows.length, 1);
    console.log('Publik läsning, skrivskydd för anon/authenticated och service_role-skrivning verifierade.');
  } finally {
    await db.close();
  }
}
