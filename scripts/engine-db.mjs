// Local-only PGlite fixture database. No network or production credentials.
import { readFile, readdir } from 'node:fs/promises';
export async function createEngineDb({ includePhase3 = true } = {}) {
  const path = process.env.PGLITE_MODULE;
  if (!path) throw new Error('Ange PGLITE_MODULE till PGlite installerad utanför worktree');
  const { PGlite } = await import(path);
  const { pg_trgm } = await import(path.replace(/index\.js$/, 'contrib/pg_trgm.js'));
  const db = new PGlite({ extensions: { pg_trgm } });
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE SCHEMA extensions; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT NULLIF(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    GRANT USAGE ON SCHEMA public,auth,extensions TO anon,authenticated,service_role;`);
  for (const f of (await readdir('supabase/migrations')).filter(f=>f.endsWith('.sql') && Number(f.match(/_(\d{4})_/)?.[1]) < (includePhase3 ? 17 : 13)).sort())
    await db.exec(await readFile(`supabase/migrations/${f}`, 'utf8'));
  if (includePhase3) await db.exec(await readFile('supabase/migrations/20261219100000_0016_kalibrering.sql', 'utf8'));
  await db.exec('GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated,service_role; GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;');
  return db;
}
