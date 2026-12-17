import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { readFile, readdir } from 'node:fs/promises';
import golden from '../../../../src/lib/__fixtures__/golden-foods.json';
import seedSnapshot from '../../../../src/lib/__fixtures__/seed-recipe-points.json';
import { calculatePointsPer100g, getPointEngineConfig } from '../../../../src/lib/points';
import { toSql } from '../../../../scripts/livsmedelsverket.mjs';
const modulePath = process.env.PGLITE_MODULE;
const A='00000000-0000-4000-8000-000000000001', B='00000000-0000-4000-8000-000000000002';
let db: any, food: string, recipe: string;
async function asUser(user: string | null, sql: string, params: unknown[] = []) {
  await db.exec(`SET ROLE ${user ? 'authenticated' : 'anon'}`);
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[user ?? '']);
  try { return await db.query(sql,params); } finally { await db.exec('RESET ROLE'); }
}
(modulePath ? describe : describe.skip)('phase 2 data migrations, parity and user isolation', () => {
  beforeAll(async () => {
    const { PGlite } = await import(/* @vite-ignore */ modulePath!);
    const { pg_trgm } = await import(/* @vite-ignore */ modulePath!.replace(/index\.js$/, 'contrib/pg_trgm.js'));
    db=new PGlite({extensions:{pg_trgm}});
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
      CREATE SCHEMA auth; CREATE SCHEMA extensions; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text);
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT NULLIF(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      GRANT USAGE ON SCHEMA public,auth,extensions TO anon,authenticated,service_role;`);
    const files=(await readdir('supabase/migrations')).filter(f=>/\.sql$/.test(f) && Number(f.match(/_(\d{4})_/)?.[1]) < 17).sort();
    for (const f of files) await db.exec(await readFile(`supabase/migrations/${f}`,'utf8'));
    await db.exec(await readFile('supabase/migrations/20261217100000_0011_fas2_data.sql','utf8'));
    // Match Supabase default grants only for pre-existing tables; new table grants belong to 0011.
    for (const table of ['foods','food_nutrition','food_sources','food_servings','recipes','food_log','saved_meals','point_engine_rules','point_engine_versions'])
      await db.exec(`GRANT SELECT,INSERT,UPDATE,DELETE ON ${table} TO authenticated; GRANT SELECT ON ${table} TO anon;`);
    await db.query('INSERT INTO auth.users(id) VALUES ($1),($2)',[A,B]);
    food=(await db.query('SELECT id FROM foods ORDER BY name LIMIT 1')).rows[0].id;
    recipe=(await db.query('SELECT id FROM recipes ORDER BY name LIMIT 1')).rows[0].id;
  });
  afterAll(async()=>{ await db?.close(); });
  it('0011 ran twice and exposes source metadata to anon', async()=>{
    const source=(await db.query("SELECT id FROM food_sources WHERE slug='livsmedelsverket'")).rows[0].id;
    const id=(await db.query("INSERT INTO foods(name,source_id) VALUES ('Källtest',$1) RETURNING id",[source])).rows[0].id;
    expect((await asUser(null,'SELECT * FROM food_source_info($1)',[id])).rows[0]).toMatchObject({source_name:'Livsmedelsverket',license:'CC BY 4.0',source_version:null,source_fetched_at:null});
  });
  it('stores SLV version/fetch date and remains upsertable',async()=>{
    const sql=toSql([{nummer:999111,name:'Versionstest',version:'2026.1',fetched_at:'2026-12-16T12:00:00Z',group:'Vatten',nutrition:{kcal:0}}]);
    await db.exec(`BEGIN;${sql}COMMIT;`); await db.exec(`BEGIN;${sql}COMMIT;`);
    const rows=(await db.query("SELECT * FROM foods WHERE external_id='999111'")).rows;
    expect(rows).toHaveLength(1); expect(rows[0].source_version).toBe('2026.1');
    expect(rows[0].source_fetched_at.toISOString()).toBe('2026-12-16T12:00:00.000Z');
  });
  it('all golden foods and recipes agree with SQL ±0.05, including zero coefficients',async()=>{
    const config=getPointEngineConfig();
    for(const c of golden.cases){
      for(const [key,value] of Object.entries({...config.rules,...c.rules}))
        await db.query('UPDATE point_engine_rules SET rule_value=$1 WHERE rule_key=$2',[value,key]);
      const n={id:A,food_id:food,...c.nutrition};
      const sql=(await db.query('SELECT round(food_points_100g(jsonb_populate_record(NULL::food_nutrition,$1::jsonb)),1)::float8 AS points',[JSON.stringify(n)])).rows[0].points;
      expect(Math.abs(sql-c.expected),c.name).toBeLessThanOrEqual(.05);
      expect(Math.abs(sql-calculatePointsPer100g(n,false,undefined,{...config,rules:{...config.rules,...c.rules}} as typeof config)!),c.name).toBeLessThanOrEqual(.05);
    }
    for(const [key,value] of Object.entries(config.rules)) await db.query('UPDATE point_engine_rules SET rule_value=$1 WHERE rule_key=$2',[value,key]);
    expect((await db.query("SELECT food_points_100g(jsonb_populate_record(NULL::food_nutrition,'{\"kcal\":null,\"per_amount\":100}')) AS points")).rows[0].points).toBeNull();
  });
  it('all available seed recipes stay within 10% of the deliberate snapshot',async()=>{
    // This checkout contains 15 seed recipes, not the 18 stated in the brief.
    const rows=(await db.query('SELECT name,total_points::float8 AS total_points FROM recipes WHERE created_by IS NULL ORDER BY name')).rows;
    expect(rows.map((r:any)=>r.name)).toEqual(seedSnapshot.map(r=>r.name));
    for(const saved of seedSnapshot){
      const actual=rows.find((r:any)=>r.name===saved.name);
      expect(Math.abs(actual.total_points-saved.total_points)/Math.max(saved.total_points,.001),saved.name).toBeLessThanOrEqual(.1);
    }
    // Recompute from the ingredient nutrients and active SQL formula, so engine regressions cannot hide behind stored totals.
    for(const saved of seedSnapshot){
      const {rows:[r]}=await db.query(`SELECT sum(CASE WHEN f.zero_point THEN 0 ELSE
        food_points_100g(n)*i.weight_g/100 END)::float8 AS points
        FROM recipe_ingredients i JOIN recipes r ON r.id=i.recipe_id JOIN foods f ON f.id=i.food_id
        JOIN food_nutrition n ON n.food_id=f.id WHERE r.name=$1`,[saved.name]);
      // Original seed totals include the seed's own zero-point handling; compare independent ingredient sum.
      expect(Math.abs(r.points-saved.total_points)/Math.max(saved.total_points,.001),saved.name).toBeLessThanOrEqual(.1);
    }
  });
  it('favorites enforce exactly one target, uniqueness and owner-only read/insert/delete',async()=>{
    await asUser(B,'INSERT INTO food_favorites(food_id) VALUES ($1)',[food]);
    expect((await asUser(A,'SELECT * FROM food_favorites')).rows).toHaveLength(0);
    await expect(asUser(A,'INSERT INTO food_favorites(user_id,food_id) VALUES ($1,$2)',[B,food])).rejects.toThrow();
    await expect(asUser(A,'INSERT INTO food_favorites DEFAULT VALUES')).rejects.toThrow();
    await expect(asUser(A,'INSERT INTO food_favorites(food_id,recipe_id) VALUES ($1,$2)',[food,recipe])).rejects.toThrow();
    await asUser(A,'INSERT INTO food_favorites(food_id) VALUES ($1)',[food]);
    await expect(asUser(A,'INSERT INTO food_favorites(food_id) VALUES ($1)',[food])).rejects.toThrow();
    await asUser(A,'DELETE FROM food_favorites WHERE user_id=$1',[B]);
    expect((await asUser(B,'SELECT * FROM food_favorites')).rows).toHaveLength(1);
    await asUser(A,'DELETE FROM food_favorites');
    expect((await asUser(A,'SELECT * FROM food_favorites')).rows).toHaveLength(0);
  });
  it('copies own full days and meals, preserving snapshots; deduplicates overlapping requests for 10s',async()=>{
    await db.query(`INSERT INTO food_log(user_id,food_id,name,meal_type,quantity,unit,weight_g,points,nutrition_snapshot,logged_at) VALUES
      ($1,$3,'A frukost','breakfast',2,'g',2,3,'{"kcal":100}','2026-12-01'),
      ($1,$3,'A lunch','lunch',4,'g',4,5,'{"kcal":200}','2026-12-01'),
      ($2,$3,'B middag','dinner',1,'g',1,99,'{}','2026-12-01')`,[A,B,food]);
    const copy=async(user:string,from:string,to:string,meal:string|null=null)=>(await asUser(user,'SELECT copy_food_log($1,$2,$3) AS n',[from,to,meal])).rows[0].n;
    expect(await copy(A,'2026-12-01','2026-12-02','breakfast')).toBe(1);
    expect(await copy(A,'2026-12-01','2026-12-02','breakfast')).toBe(0);
    expect(await copy(A,'2026-12-01','2026-12-02')).toBe(1);
    expect(await copy(A,'2026-12-01','2026-12-02')).toBe(0);
    expect(await copy(A,'2026-12-01','2026-12-03')).toBe(2);
    const rows=(await asUser(A,"SELECT name,quantity,points,nutrition_snapshot FROM food_log WHERE logged_at='2026-12-03' ORDER BY name")).rows;
    expect(rows).toEqual([{name:'A frukost',quantity:'2',points:'3',nutrition_snapshot:{kcal:100}},{name:'A lunch',quantity:'4',points:'5',nutrition_snapshot:{kcal:200}}]);
    await db.exec("UPDATE food_log_copy_requests SET copied_at=clock_timestamp()-interval '11 seconds'");
    expect(await copy(A,'2026-12-01','2026-12-02','breakfast')).toBe(1);
    await db.query("INSERT INTO food_log(user_id,name,meal_type,logged_at) VALUES ($1,'B hemlig','lunch','2026-11-01')",[B]);
    expect(await copy(A,'2026-11-01','2026-11-02')).toBe(0);
    expect((await asUser(A,'SELECT * FROM recent_foods()')).rows).toHaveLength(1);
    await expect(copy(A,'2026-12-01','2026-12-01')).rejects.toThrow();
    await expect(asUser(null,"SELECT copy_food_log('2026-12-01','2026-12-03')")).rejects.toThrow();
  });
  it('recent_foods keeps each latest food/recipe amount, unit and meal and excludes other users',async()=>{
    await db.query(`INSERT INTO food_log(user_id,food_id,name,meal_type,quantity,unit,logged_at) VALUES
      ($1,$3,'Senast','snack',75,'g','2026-12-30'), ($2,$3,'B senare','dinner',99,'g','2026-12-31')`,[A,B,food]);
    await db.query(`INSERT INTO food_log(user_id,recipe_id,name,meal_type,quantity,unit,logged_at)
      VALUES ($1,$2,'Recept','lunch',2,'serving','2026-12-29')`,[A,recipe]);
    const rows=(await asUser(A,'SELECT * FROM recent_foods()')).rows;
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({name:'Senast',quantity:'75',unit:'g',meal_type:'snack'});
    expect(rows[1]).toMatchObject({name:'Recept',quantity:'2',unit:'serving',recipe_id:recipe});
    expect((await asUser(A,'SELECT * FROM recent_foods(1)')).rows).toHaveLength(1);
    expect((await asUser(A,'SELECT * FROM recent_foods(-1)')).rows).toHaveLength(0);
  });
  it('favorites permit visible recipes and own saved meals but reject other owners and hidden recipes',async()=>{
    const meal=(await db.query("INSERT INTO saved_meals(user_id,name) VALUES ($1,'B mat') RETURNING id",[B])).rows[0].id;
    await expect(asUser(A,'INSERT INTO food_favorites(saved_meal_id) VALUES ($1)',[meal])).rejects.toThrow();
    await asUser(B,'INSERT INTO food_favorites(saved_meal_id) VALUES ($1)',[meal]);
    await asUser(A,'INSERT INTO food_favorites(recipe_id) VALUES ($1)',[recipe]);
    const privateRecipe=(await db.query("INSERT INTO recipes(name,created_by,visibility) VALUES ('Privat B',$1,'private') RETURNING id",[B])).rows[0].id;
    await expect(asUser(A,'INSERT INTO food_favorites(recipe_id) VALUES ($1)',[privateRecipe])).rejects.toThrow();
    await asUser(B,'INSERT INTO food_favorites(recipe_id) VALUES ($1)',[privateRecipe]);
    await expect(asUser(A,'UPDATE food_favorites SET user_id=$1',[B])).rejects.toThrow();
    await expect(asUser(null,'SELECT * FROM food_favorites')).rejects.toThrow();
  });
  it('rolls back both copy receipts and log rows when any destination insert fails',async()=>{
    await db.query("INSERT INTO food_log(user_id,name,meal_type,logged_at) VALUES ($1,'Rollbacktest','lunch','2026-10-01')",[A]);
    await db.exec(`CREATE FUNCTION test_fail_copy() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
      IF NEW.logged_at='2026-10-02' THEN RAISE EXCEPTION 'Test rollback'; END IF; RETURN NEW; END $$;
      CREATE TRIGGER test_fail_copy BEFORE INSERT ON food_log FOR EACH ROW EXECUTE FUNCTION test_fail_copy();`);
    try {
      await expect(asUser(A,"SELECT copy_food_log('2026-10-01','2026-10-02')")).rejects.toThrow('Test rollback');
      expect((await db.query("SELECT * FROM food_log_copy_requests WHERE target_date='2026-10-02'")).rows).toHaveLength(0);
      expect((await db.query("SELECT * FROM food_log WHERE logged_at='2026-10-02'")).rows).toHaveLength(0);
    } finally { await db.exec('DROP TRIGGER test_fail_copy ON food_log; DROP FUNCTION test_fail_copy();'); }
  });
  it('search ranks exact names before partial matches, returns points/servings and bounds limits',async()=>{
    const start=performance.now();
    const {rows}=await asUser(null,"SELECT * FROM search_foods('Havregryn')");
    console.info(`PGlite seed search: ${(performance.now()-start).toFixed(1)} ms`);
    expect(rows[0].name).toBe('Havregryn');
    expect(rows[0].points_per_100g).not.toBeNull();expect(rows[0].serving_size_g).not.toBeNull();
    expect((await asUser(null,"SELECT * FROM search_foods('a',10000)")).rows).toHaveLength(0);
    for(const q of ['[]','.*','%%','mjölk','havre']) await expect(asUser(null,'SELECT * FROM search_foods($1)',[q])).resolves.toBeDefined();
  });
});
