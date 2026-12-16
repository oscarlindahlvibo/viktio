// Install PGlite OUTSIDE the worktree and run with PGLITE_MODULE=/absolute/path/to/dist/index.js.
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { readFile, readdir } from 'node:fs/promises';
import { toSql } from '../../../../scripts/livsmedelsverket.mjs';
import { calculatePointsPer100g, getPointEngineConfig } from '../../../../src/lib/points';

const modulePath = process.env.PGLITE_MODULE;
const dbTests = modulePath ? describe : describe.skip;
const A = '00000000-0000-4000-8000-000000000001';
const B = '00000000-0000-4000-8000-000000000002';
const ADMIN = '00000000-0000-4000-8000-000000000003';
const migrationDir = `${process.cwd()}/supabase/migrations`;
let db: any;
let migration: string;
let seed: string;
let privateA: string;
let privateB: string;
let hidden: string;
let koket: string;
async function asRole(role: string, user: string | null, sql: string, params: unknown[] = []) {
  await db.exec(`SET ROLE ${role}`);
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [user ?? '']);
  try { return await db.query(sql, params); } finally { await db.exec('RESET ROLE'); }
}
async function insertRecipe(name: string, createdBy: string | null, extra = '') {
  return (await db.query(`INSERT INTO recipes(name, created_by${extra ? ', ' + extra.split('=')[0] : ''}) VALUES ($1, $2${extra ? ', ' + extra.slice(extra.indexOf('=') + 1) : ''}) RETURNING id`, [name, createdBy])).rows[0].id;
}

dbTests('PGlite migrations 0001–0009, RLS and TS/SQL parity', () => {
  beforeAll(async () => {
    const { PGlite } = await import(/* @vite-ignore */ modulePath!);
    const { pg_trgm } = await import(/* @vite-ignore */ modulePath!.replace(/index\.js$/, 'contrib/pg_trgm.js'));
    db = new PGlite({ extensions: { pg_trgm } });
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
      CREATE SCHEMA auth; CREATE SCHEMA extensions;
      CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
        $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;
      GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;`);
    const files = (await readdir(migrationDir)).filter(f => /_000[1-8]_/.test(f)).sort();
    expect(files).toHaveLength(8);
    for (const file of files) await db.exec(await readFile(`${migrationDir}/${file}`, 'utf8'));
    await db.exec(`GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
      INSERT INTO auth.users(id) VALUES ('${A}'), ('${B}'), ('${ADMIN}');
      INSERT INTO app_admins(user_id) VALUES ('${ADMIN}');`);
    seed = await insertRecipe('Test seed', null);
    privateA = await insertRecipe('A imported', A, "status='imported'");
    privateB = await insertRecipe('B imported', B, "status='imported'");
    hidden = await insertRecipe('Köket name', null, "source_name='Köket.se'");
    koket = await insertRecipe('Köket URL', A, "source_url='https://www.koket.se/test'");
    for (const id of [seed, privateA, privateB, hidden, koket]) {
      await db.query("INSERT INTO recipe_ingredients(recipe_id, raw_text) VALUES ($1, '100 g mat')", [id]);
    }
    migration = await readFile(`${migrationDir}/20261216100000_0009_fas1_recipes_points.sql`, 'utf8');
    await db.exec(migration);
  });
  afterAll(async () => { await db?.close(); });
  it('migrates visibility and can run 0009 twice', async () => {
    const state = async () => (await db.query('SELECT id, visibility FROM recipes ORDER BY id')).rows;
    const before = await state();
    expect(before.find((r: any) => r.id === privateA).visibility).toBe('private');
    expect(before.find((r: any) => r.id === hidden).visibility).toBe('hidden');
    expect(before.find((r: any) => r.id === koket).visibility).toBe('hidden');
    expect(before.find((r: any) => r.id === seed).visibility).toBe('public');
    await db.exec(migration);
    expect(await state()).toEqual(before);
  });
  it('anon cannot read private/hidden recipes or their ingredients', async () => {
    for (const table of ['recipes', 'recipe_ingredients']) {
      const col = table === 'recipes' ? 'id' : 'recipe_id';
      const { rows } = await asRole('anon', null, `SELECT ${col} AS id FROM ${table}`);
      expect(rows.some((r: any) => r.id === seed)).toBe(true);
      for (const id of [privateA, privateB, hidden, koket]) expect(rows.some((r: any) => r.id === id)).toBe(false);
    }
  });
  it('A sees own imports but cannot see B private recipes, ingredients or saved links', async () => {
    for (const table of ['recipes', 'recipe_ingredients']) {
      const col = table === 'recipes' ? 'id' : 'recipe_id';
      const { rows } = await asRole('authenticated', A, `SELECT ${col} AS id FROM ${table}`);
      expect(rows.some((r: any) => r.id === privateA)).toBe(true);
      expect(rows.some((r: any) => r.id === privateB)).toBe(false);
    }
    await expect(asRole('authenticated', A, 'INSERT INTO user_recipes(user_id, recipe_id) VALUES ($1, $2)', [A, privateB])).rejects.toThrow();
  });
  it('A cannot update/delete seed or B recipes or alter ownership; can manage own recipe', async () => {
    for (const id of [seed, privateB]) {
      expect((await asRole('authenticated', A, "UPDATE recipes SET name='changed' WHERE id=$1 RETURNING id", [id])).rows).toHaveLength(0);
      expect((await asRole('authenticated', A, 'DELETE FROM recipes WHERE id=$1 RETURNING id', [id])).rows).toHaveLength(0);
      expect((await asRole('authenticated', A, "UPDATE recipe_ingredients SET raw_text='changed' WHERE recipe_id=$1 RETURNING id", [id])).rows).toHaveLength(0);
      await expect(asRole('authenticated', A, "INSERT INTO recipe_ingredients(recipe_id) VALUES ($1)", [id])).rejects.toThrow();
    }
    await expect(asRole('authenticated', A, 'UPDATE recipes SET created_by=$1 WHERE id=$2', [B, privateA])).rejects.toThrow();
    await expect(asRole('authenticated', A, "INSERT INTO recipes(name,created_by) VALUES ('bad',NULL)")).rejects.toThrow();
    expect((await asRole('authenticated', A, "UPDATE recipes SET name='own' WHERE id=$1 RETURNING id", [privateA])).rows).toHaveLength(1);
    const result = await asRole('authenticated', A, "INSERT INTO recipes(name,created_by,visibility) VALUES ('own',$1,'private') RETURNING id", [A]);
    expect((await asRole('authenticated', A, 'DELETE FROM recipes WHERE id=$1 RETURNING id', [result.rows[0].id])).rows).toHaveLength(1);
  });
  it('admin sees all and may write seed and hidden recipes', async () => {
    const { rows } = await asRole('authenticated', ADMIN, 'SELECT id FROM recipes');
    for (const id of [seed, privateA, privateB, hidden, koket]) expect(rows.some((r: any) => r.id === id)).toBe(true);
    expect((await asRole('authenticated', ADMIN, 'SELECT * FROM recipe_ingredients WHERE recipe_id=$1', [privateB])).rows).toHaveLength(1);
    expect((await asRole('authenticated', ADMIN, "UPDATE recipes SET name='admin' WHERE id=$1 RETURNING id", [seed])).rows).toHaveLength(1);
  });
  it('counts missing matches and weights but excludes high-confidence zero-weight headings', async () => {
    const food = (await db.query('SELECT id FROM foods LIMIT 1')).rows[0].id;
    await db.query('DELETE FROM recipe_ingredients WHERE recipe_id=$1', [privateA]);
    await db.query(`INSERT INTO recipe_ingredients(recipe_id, food_id, weight_g, confidence) VALUES
      ($1, NULL, NULL, 'unmatched'), ($1, $2, NULL, 'low'), ($1, $2, 0, 'low'),
      ($1, NULL, 0, 'high'), ($1, $2, 100, 'high')`, [privateA, food]);
    await db.query('SELECT recalculate_recipe($1)', [privateA]);
    expect((await db.query('SELECT unmatched_count FROM recipes WHERE id=$1', [privateA])).rows[0].unmatched_count).toBe(3);
  });
  it('upserts SLV records twice, preserving row IDs, unknown values and unrelated nutrition', async () => {
    await db.exec(await readFile(`${migrationDir}/20261217100000_0011_fas2_data.sql`, 'utf8'));
    const foods = [{ nummer: 999001, name: 'SLV test', group: null, nutrition: { kcal: 0, protein_g: null, sodium_mg: 'bad' } }];
    const query = `SELECT n.* FROM food_nutrition n JOIN foods f ON f.id=n.food_id WHERE f.external_id='999001'`;
    await db.exec(`BEGIN; ${toSql(foods)} COMMIT;`);
    const first = (await db.query(query)).rows[0];
    expect(first.kcal).toBe('0');
    expect(first.protein_g).toBeNull();
    expect(first.sodium_mg).toBeNull();
    const unrelated = (await db.query('SELECT id FROM food_nutrition WHERE id <> $1 LIMIT 1', [first.id])).rows[0].id;
    foods[0].nutrition.kcal = 100;
    await db.exec(`BEGIN; ${toSql(foods)} COMMIT;`);
    const second = (await db.query(query)).rows;
    expect(second).toHaveLength(1);
    expect(second[0].id).toBe(first.id);
    expect(second[0].kcal).toBe('100');
    expect((await db.query('SELECT id FROM food_nutrition WHERE id=$1', [unrelated])).rows).toHaveLength(1);
  });
  it('treats missing energy as unknown, other missing nutrients as 0, and restricts matching RPCs to service role', async () => {
    const points = async (n: Record<string, number | null>) => (await db.query(
      `SELECT food_points_100g(jsonb_populate_record(NULL::food_nutrition, $1::jsonb)) AS points`, [JSON.stringify(n)])).rows[0].points;
    const base = { kcal: 100, protein_g: 0, sugar_g: 0, saturated_fat_g: 0, fat_g: 0, fiber_g: 0, sodium_mg: 0, per_amount: 100 };
    expect(Number(await points({ ...base, protein_g: null }))).toBeCloseTo(3, 5);
    expect(await points({ ...base, kcal: null })).toBeNull();
    await expect(asRole('authenticated', A, 'SELECT recalculate_recipe($1)', [privateA])).rejects.toThrow();
    await expect(asRole('service_role', null, 'SELECT recalculate_recipe($1)', [privateA])).resolves.toBeDefined();
    const badFood = (await db.query("SELECT id FROM foods WHERE external_id='999001'")).rows[0].id;
    const ingredient = (await db.query('SELECT id FROM recipe_ingredients WHERE recipe_id=$1 LIMIT 1', [privateA])).rows[0].id;
    await expect(asRole('service_role', null,
      "SELECT apply_ingredient_match($1, $2, 1, 'g', 100, 'high')", [ingredient, badFood])).rejects.toThrow();
  });
  it('runs the same ten foods through TS and SQL with default and zero coefficients (±0.05)', async () => {
    // kcal, protein, carbs, sugar, fat, saturated fat, fiber, sodium, per_amount
    const foods = [
      [100, 0, 0, 0, 0, 0, 0, 0, 50], [370, 12, 60, 1.2, 7, 1.3, 10, 5, 100],
      [89, 1.1, 23, 12, 0.3, 0.1, 2.6, 1, 100], [52, 0.3, 14, 10, 0.2, 0, 2.4, 1, 100],
      [130, 2.7, 28, 0.1, 0.3, 0.1, 0.4, 1, 100], [350, 12, 70, 3, 2, 0.4, 4, 10, 100],
      [884, 0, 0, 0, 100, 14, 0, 0, 100], [250, 20, 0, 0, 18, 8, 0, 700, 100],
      [10, 30, 0, 0, 0, 0, 20, 0, 100], [0, 0, 0, 0, 0, 0, 0, 0, 100],
    ];
    const config = getPointEngineConfig();
    const food = (await db.query('SELECT id FROM foods LIMIT 1')).rows[0].id;
    for (const zero of [false, true]) {
      const rules = { ...config.rules, ...(zero ? { calorie_weight: 0, protein_weight: 0, sugar_weight: 0, fat_weight: 0, saturated_fat_weight: 0, fiber_weight: 0, sodium_weight: 0 } : {}) };
      for (const [key, value] of Object.entries(rules)) {
        await db.query('UPDATE point_engine_rules SET rule_value=$1 WHERE rule_key=$2 AND engine_version_id=(SELECT id FROM point_engine_versions WHERE is_active LIMIT 1)', [value, key]);
      }
      for (const [kcal, protein_g, carbohydrate_g, sugar_g, fat_g, saturated_fat_g, fiber_g, sodium_mg, per_amount] of foods) {
        const n = { id: A, food_id: food, kcal, protein_g, carbohydrate_g, sugar_g, fat_g, saturated_fat_g, fiber_g, sodium_mg, per_amount, unit: 'g', salt_g: 0 };
        const { rows } = await db.query(`WITH n AS (SELECT jsonb_populate_record(NULL::food_nutrition, $1::jsonb) AS row)
          SELECT round(food_points_100g(n.row), 1)::float8 AS points FROM n`, [JSON.stringify(n)]);
        expect(Math.abs(rows[0].points - calculatePointsPer100g(n, false, undefined, { ...config, rules })!)).toBeLessThanOrEqual(0.05);
      }
    }
    expect((await db.query('SELECT n_or(0, 1) AS zero, n_or(NULL, 1) AS missing')).rows[0]).toEqual({ zero: '0', missing: '1' });
  });
});
