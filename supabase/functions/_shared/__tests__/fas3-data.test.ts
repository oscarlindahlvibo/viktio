import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { createEngineDb } from '../../../../scripts/engine-db.mjs';
import { calculatePointsFromNutrition, calculatePointsPer100g, DEFAULT_CONFIG, V2_CONFIG, isZeroPointForVersion } from '../../../../src/lib/points';
import golden from '../../../../src/lib/__fixtures__/golden-foods.json';
import v2 from '../../../../src/lib/__fixtures__/golden-foods-v2.json';
import nordic from '../../../../src/lib/__fixtures__/matvaretabellen-sample.json';
import { mapMatvaretabellen } from '../../../../scripts/matvaretabellen.mjs';
import { mapFineli } from '../../../../scripts/fineli.mjs';
import { nordicSql, csv } from '../../../../scripts/nordic-common.mjs';
const A='00000000-0000-4000-8000-000000000001', B='00000000-0000-4000-8000-000000000002', ADMIN='00000000-0000-4000-8000-000000000003';
let db:any;
async function asUser(user:string,sql:string,params:unknown[]=[]) {
  await db.exec('SET ROLE authenticated');
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[user]);
  try {return await db.query(sql,params);} finally {await db.exec('RESET ROLE');}
}
(process.env.PGLITE_MODULE ? describe : describe.skip)('0013 twice after 0001–0012: RLS, version parity and corrections',()=>{
  beforeAll(async()=>{
    db=await createEngineDb();
    await db.query('INSERT INTO auth.users(id) VALUES ($1),($2),($3)',[A,B,ADMIN]);
    await db.query('INSERT INTO app_admins(user_id) VALUES ($1)',[ADMIN]);
  });
  afterAll(async()=>{await db?.close();});
  it('starts on unchanged v1 and reapplying 0013 preserves rules and activation',async()=>{
    const versions=(await db.query('SELECT version,is_active FROM point_engine_versions ORDER BY version')).rows;
    expect(versions).toEqual([{version:'v1',is_active:true},{version:'v2',is_active:false}]);
    const r=(await db.query("SELECT rule_key,rule_value FROM point_engine_rules WHERE engine_version_id=(SELECT id FROM point_engine_versions WHERE version='v1') ORDER BY rule_key")).rows;
    await db.exec(await readFile('supabase/migrations/20261218100000_0013_fas3_data.sql','utf8'));
    await db.exec(await readFile('supabase/migrations/20261219100000_0016_kalibrering.sql','utf8'));
    expect((await db.query("SELECT rule_key,rule_value FROM point_engine_rules WHERE engine_version_id=(SELECT id FROM point_engine_versions WHERE version='v1') ORDER BY rule_key")).rows).toEqual(r);
    expect((await db.query('SELECT version,is_active FROM point_engine_versions ORDER BY version')).rows).toEqual(versions);
  });
  it('has no unconditional write policy on shared reference tables',async()=>{
    const rows=(await db.query(`SELECT tablename,policyname,qual,with_check FROM pg_policies WHERE schemaname='public' AND cmd<>'SELECT'
      AND tablename IN ('foods','food_nutrition','food_servings','ingredient_mappings','food_categories','food_sources','external_products','recipe_sources','exercises','app_settings','provider_cache','point_engine_rules','point_engine_versions','zero_point_rules')`)).rows;
    expect(rows.length).toBe(42);
    for(const r of rows) {expect(r.qual).not.toBe('true');expect(r.with_check).not.toBe('true');}
  });
  it('ordinary users cannot write engine versions/rules/zero rules; admin can',async()=>{
    expect((await asUser(A,'UPDATE point_engine_rules SET rule_value=999 RETURNING id')).rows).toHaveLength(0);
    expect((await asUser(A,"UPDATE point_engine_versions SET label='bad' RETURNING id")).rows).toHaveLength(0);
    expect((await asUser(A,'DELETE FROM zero_point_rules RETURNING id')).rows).toHaveLength(0);
    await expect(asUser(A,"INSERT INTO point_engine_versions(version,label) VALUES('bad','bad')")).rejects.toThrow();
    await expect(asUser(A,"INSERT INTO point_engine_rules(engine_version_id,rule_key,rule_value) SELECT id,'bad',1 FROM point_engine_versions LIMIT 1")).rejects.toThrow();
    await expect(asUser(A,"INSERT INTO zero_point_rules(category_id) SELECT id FROM food_categories LIMIT 1")).rejects.toThrow();
    expect((await asUser(ADMIN,"UPDATE point_engine_versions SET label=label WHERE version='v2' RETURNING id")).rows).toHaveLength(1);
    expect((await asUser(ADMIN,"UPDATE point_engine_rules SET rule_value=rule_value WHERE rule_key='protein_weight' RETURNING id")).rows).toHaveLength(2);
    await asUser(ADMIN,"INSERT INTO point_engine_versions(version,label) VALUES('admin-test','test')");
    await asUser(ADMIN,"INSERT INTO point_engine_rules(engine_version_id,rule_key,rule_value) SELECT id,'test',1 FROM point_engine_versions WHERE version='admin-test'");
    await asUser(ADMIN,"DELETE FROM point_engine_rules WHERE rule_key='test'");
    await asUser(ADMIN,"DELETE FROM point_engine_versions WHERE version='admin-test'");
    const cat=(await asUser(ADMIN,"INSERT INTO food_categories(name,slug) VALUES('Admin test','admin-test') RETURNING id")).rows[0].id;
    await asUser(ADMIN,'INSERT INTO zero_point_rules(category_id) VALUES($1)',[cat]);
    expect((await asUser(ADMIN,'DELETE FROM zero_point_rules WHERE category_id=$1 RETURNING id',[cat])).rows).toHaveLength(1);
    await asUser(ADMIN,'DELETE FROM food_categories WHERE id=$1',[cat]);
  });
  it('blocks shared and other-owner food/nutrition/serving writes but allows own and admin writes',async()=>{
    const shared=(await db.query('SELECT id FROM foods WHERE created_by IS NULL LIMIT 1')).rows[0].id;
    const own=(await asUser(A,"INSERT INTO foods(name,created_by) VALUES ('own',$1) RETURNING id",[A])).rows[0].id;
    const other=(await asUser(B,"INSERT INTO foods(name,created_by) VALUES ('other',$1) RETURNING id",[B])).rows[0].id;
    await asUser(B,'INSERT INTO food_nutrition(food_id,kcal) VALUES ($1,100)',[other]);
    for(const f of [shared,other]) {
      expect((await asUser(A,"UPDATE foods SET name='bad' WHERE id=$1 RETURNING id",[f])).rows).toHaveLength(0);
      expect((await asUser(A,'UPDATE food_nutrition SET kcal=1 WHERE food_id=$1 RETURNING id',[f])).rows).toHaveLength(0);
      await expect(asUser(A,'INSERT INTO food_nutrition(food_id,kcal) VALUES ($1,1)',[f])).rejects.toThrow();
      await expect(asUser(A,"INSERT INTO food_servings(food_id,label,amount_g) VALUES ($1,'bad',1)",[f])).rejects.toThrow();
    }
    await expect(asUser(A,'UPDATE foods SET created_by=$1 WHERE id=$2',[B,own])).rejects.toThrow();
    await asUser(A,'INSERT INTO food_nutrition(food_id,kcal) VALUES ($1,100)',[own]);
    await asUser(A,"INSERT INTO food_servings(food_id,label,amount_g) VALUES ($1,'portion',150)",[own]);
    expect((await asUser(A,'UPDATE food_nutrition SET kcal=200 WHERE food_id=$1 RETURNING id',[own])).rows).toHaveLength(1);
    expect((await asUser(ADMIN,'UPDATE food_nutrition SET kcal=kcal WHERE food_id=$1 RETURNING id',[shared])).rows.length).toBeGreaterThan(0);
    expect((await asUser(ADMIN,'UPDATE foods SET name=name WHERE id=$1 RETURNING id',[other])).rows).toHaveLength(1);
  });
  it('both versions match independently calculated golden values and TypeScript ±0.05',async()=>{
    for(const [version,cases,config] of [['v1',golden.cases,DEFAULT_CONFIG],['v2',v2.cases,V2_CONFIG]] as const) {
      for(const c of cases) {
        const rules={...config.rules,...('rules' in c ? c.rules : {})};
        for(const [key,value] of Object.entries(rules)) await db.query('UPDATE point_engine_rules SET rule_value=$1 WHERE rule_key=$2 AND engine_version_id=(SELECT id FROM point_engine_versions WHERE version=$3)',[value,key,version]);
        const p=(await db.query("SELECT round(CASE WHEN $2='v2' THEN food_v2_points(jsonb_populate_record(NULL::food_nutrition,$1::jsonb),$3,$4) ELSE food_points_100g_v(jsonb_populate_record(NULL::food_nutrition,$1::jsonb),$2) END,1)::float8 p",[JSON.stringify(c.nutrition),version,'category' in c ? c.category : '',c.name])).rows[0].p;
        expect(Math.abs(p-c.expected),`${version} ${c.name}`).toBeLessThanOrEqual(.05);
        expect(Math.abs(p-calculatePointsPer100g(c.nutrition as any,false,null,{...config,rules}, { category: 'category' in c ? String(c.category) : '', name: c.name })!),`${version} ${c.name} TS`).toBeLessThanOrEqual(.05);
      }
      for(const [key,value] of Object.entries(config.rules)) await db.query('UPDATE point_engine_rules SET rule_value=$1 WHERE rule_key=$2 AND engine_version_id=(SELECT id FROM point_engine_versions WHERE version=$3)',[value,key,version]);
    }
  });
  it('portion scaling agrees between SQL and TypeScript for both versions, including decimal ties',async()=>{
    for (const [version, config] of [['v1',DEFAULT_CONFIG],['v2',V2_CONFIG]] as const) {
      for (const c of v2.cases) for(const weight of [25,75,150,230]) {
        const p=(await db.query("SELECT round((CASE WHEN $2='v2' THEN food_v2_points(jsonb_populate_record(NULL::food_nutrition,$1::jsonb),$4,$5) ELSE food_points_100g_v(jsonb_populate_record(NULL::food_nutrition,$1::jsonb),$2) END)*$3/100,1)::float8 p",[JSON.stringify(c.nutrition),version,weight,c.category,c.name])).rows[0].p;
        expect(Math.abs(p-calculatePointsFromNutrition(c.nutrition as any,weight,false,null,config,{category:c.category,name:c.name})!),`${version} ${c.name} ${weight}g`).toBeLessThanOrEqual(.05);
      }
    }
  });
  it('v2 restricts legacy zero flags to vegetables/mushrooms with explicit exclusions',async()=>{
    await asUser(ADMIN,"INSERT INTO food_categories(name,slug) VALUES('Svamp','svamp') ON CONFLICT(slug) DO NOTHING");
    for(const [name,category,expected] of [['Broccoli','gronsaker',true],['Svamp','svamp',true],['Potatis','gronsaker',false],['Avokado','gronsaker',false],['Oliver','gronsaker',false],['Ägg','agg',false],['Banan','frukt',false]]) {
      const p=(await db.query(`SELECT food_is_zero_v(jsonb_populate_record(NULL::foods,jsonb_build_object('name',$1::text,'zero_point',true,'category_id',(SELECT id FROM food_categories WHERE slug=$2))),'v2') p`,[name,category])).rows[0].p;
      expect(Boolean(p)).toBe(expected);
      expect(isZeroPointForVersion(true,V2_CONFIG,String(category),String(name))).toBe(expected);
    }
    const food=(await db.query("SELECT id FROM foods WHERE name='Ägg' LIMIT 1")).rows[0].id;
    expect(Number((await db.query("SELECT food_score_v($1,'v2') p",[food])).rows[0].p)).toBeGreaterThan(0);
  });
  it('A correction changes only A, takes precedence over global mapping, and survives rerun',async()=>{
    const food=(await db.query("SELECT id FROM foods WHERE name='Havregryn' LIMIT 1")).rows[0].id;
    const recipe=(await db.query("INSERT INTO recipes(name,servings,visibility) VALUES ('Shared test',2,'public') RETURNING id")).rows[0].id;
    const ing=(await db.query("INSERT INTO recipe_ingredients(recipe_id,food_id,raw_text,weight_g,confidence) VALUES ($1,$2,'test-rad',100,'high') RETURNING id",[recipe,food])).rows[0].id;
    const score=async(u:string)=>(await asUser(u,'SELECT recipe_points_for_user($1) p',[recipe])).rows[0].p;
    const before=await score(B);
    await expect(asUser(A,"INSERT INTO ingredient_mappings(user_id,raw_text,food_id) VALUES(NULL,'forbidden',$1)",[food])).rejects.toThrow();
    await expect(asUser(A,"INSERT INTO ingredient_mappings(user_id,raw_text,food_id) VALUES($1,'forbidden',$2)",[B,food])).rejects.toThrow();
    await asUser(ADMIN,"INSERT INTO ingredient_mappings(user_id,raw_text,food_id,weight_g) VALUES(NULL,'test-rad',$1,150)",[food]);
    await asUser(A,'SELECT save_ingredient_correction($1,$2,250)',[ing,food]);
    await asUser(B,'SELECT save_ingredient_correction($1,$2,100)',[ing,food]);
    const a=await score(A),b=await score(B);
    expect(a.total_points).toBeGreaterThan(b.total_points);
    expect(b.total_points).toBe(before.total_points);
    expect(a.ingredients[0].corrected).toBe(true);
    expect((await asUser(A,"SELECT * FROM ingredient_mappings WHERE user_id=$1",[B])).rows).toHaveLength(0);
    expect((await asUser(A,"UPDATE ingredient_mappings SET weight_g=999 WHERE user_id=$1 RETURNING id",[B])).rows).toHaveLength(0);
    expect((await asUser(A,"DELETE FROM ingredient_mappings WHERE user_id=$1 RETURNING id",[B])).rows).toHaveLength(0);
    await db.exec(await readFile('supabase/migrations/20261218100000_0013_fas3_data.sql','utf8'));
    await db.exec(await readFile('supabase/migrations/20261219100000_0016_kalibrering.sql','utf8'));
    expect((await score(A)).total_points).toBe(a.total_points);
    expect((await db.query('SELECT total_points FROM recipes WHERE id=$1',[recipe])).rows[0].total_points).toBe('0');
    // Same raw text in a second recipe can have a different personal answer.
    const ing2=(await db.query("INSERT INTO recipe_ingredients(recipe_id,food_id,raw_text,weight_g,confidence) VALUES ($1,$2,'test-rad',80,'high') RETURNING id",[recipe,food])).rows[0].id;
    await asUser(A,'SELECT save_ingredient_correction($1,$2,80)',[ing2,food]);
    await db.exec(await readFile('supabase/migrations/20261218100000_0013_fas3_data.sql','utf8'));
    await db.exec(await readFile('supabase/migrations/20261219100000_0016_kalibrering.sql','utf8'));
    expect((await asUser(A,'SELECT * FROM ingredient_mappings WHERE user_id=$1',[A])).rows).toHaveLength(2);
    const privateId=(await db.query("INSERT INTO recipes(name,created_by,visibility) VALUES('B private',$1,'private') RETURNING id",[B])).rows[0].id;
    const privateIng=(await db.query("INSERT INTO recipe_ingredients(recipe_id) VALUES($1) RETURNING id",[privateId])).rows[0].id;
    await expect(asUser(A,'SELECT save_ingredient_correction($1,$2,100)',[privateIng,food])).rejects.toThrow();
    expect((await asUser(A,'SELECT recipe_points_for_user($1) p',[privateId])).rows[0].p).toBeNull();
  });
  it('activation is admin-only, atomic, handles unknown versions, preserves logs and migration does not reactivate v1',async()=>{
    const log=(await asUser(A,"INSERT INTO food_log(user_id,name,meal_type,points,engine_version_id) SELECT $1,'Historical','lunch',7,id FROM point_engine_versions WHERE version='v1' RETURNING *",[A])).rows[0];
    await expect(asUser(A,"SELECT activate_engine_version('v2')")).rejects.toThrow();
    await expect(asUser(ADMIN,"SELECT activate_engine_version('missing')")).rejects.toThrow();
    await asUser(ADMIN,"SELECT activate_engine_version('v2')");
    await db.exec(await readFile('supabase/migrations/20261218100000_0013_fas3_data.sql','utf8'));
    await db.exec(await readFile('supabase/migrations/20261219100000_0016_kalibrering.sql','utf8'));
    expect((await db.query('SELECT version FROM point_engine_versions WHERE is_active')).rows).toEqual([{version:'v2'}]);
    expect((await asUser(A,'SELECT * FROM food_log WHERE id=$1',[log.id])).rows[0]).toEqual(log);
    expect((await asUser(A,'SELECT active_engine_config() p')).rows[0].p.version).toBe('v2');
    const food=(await db.query("SELECT id FROM foods WHERE name='Havregryn' LIMIT 1")).rows[0].id;
    const recipe=(await db.query("INSERT INTO recipes(name,servings) VALUES('Recompute test',1) RETURNING id")).rows[0].id;
    await db.query("INSERT INTO recipe_ingredients(recipe_id,food_id,weight_g,points,confidence) VALUES($1,$2,100,999,'high')",[recipe,food]);
    await expect(asUser(A,'SELECT recalculate_recipe($1)',[recipe])).rejects.toThrow();
    await db.exec('SET ROLE service_role');
    try {await db.query('SELECT recalculate_recipe($1)',[recipe]);} finally {await db.exec('RESET ROLE');}
    const cached=(await db.query('SELECT total_points,engine_version_id FROM recipes WHERE id=$1',[recipe])).rows[0];
    const expected=(await db.query("SELECT round(food_score_v($1,'v2'),1) p",[food])).rows[0].p;
    expect(cached.total_points).toBe(expected);
    expect(cached.engine_version_id).not.toBe(log.engine_version_id);
    await expect(asUser(ADMIN,'UPDATE point_engine_versions SET is_active=true')).rejects.toThrow();
    await asUser(ADMIN,"SELECT activate_engine_version('v1')");
  });
  it('Nordic per-record imports preserve nulls, IDs, original/English names and exact SLV deduplication',async()=>{
    const rows=mapMatvaretabellen(nordic.nb,nordic.en);
    expect(rows).toHaveLength(10);
    expect(rows[0].nutrition.kcal).toBe(310);
    expect(rows[0].nutrition.sodium_mg).toBe(5);
    expect(rows[0].nutrition.sugar_g).toBe(3);
    expect(rows[0].nutrition.added_sugar_g).toBe(0);
    const meta={version:'fixture-2026',fetched_at:nordic.fetched_at};
    await db.exec(nordicSql('matvaretabellen',rows,meta));
    const state=async()=>(await db.query("SELECT n.id,n.kcal,f.original_name,f.name_en FROM food_nutrition n JOIN foods f ON f.id=n.food_id JOIN food_sources s ON s.id=f.source_id WHERE s.slug='matvaretabellen' ORDER BY f.external_id")).rows;
    const before=await state(); await db.exec(nordicSql('matvaretabellen',rows,meta)); expect(await state()).toEqual(before);
    expect(before.every((r:any)=>r.name_en && r.original_name)).toBe(true);
    const f=mapFineli([{FOODID:'test-1',FOODNAME:'KAURA'}],[{FOODID:'test-1',EUFDNAME:'ENERC',BESTLOC:'1548,08'},{FOODID:'test-1',EUFDNAME:'NA',BESTLOC:'0'}],[],[{FOODID:'test-1',FOODNAME:'Oats'}],[{FOODID:'test-1',FOODNAME:'SLV exakt'}]);
    const slv=(await db.query("INSERT INTO foods(name,source_id) SELECT 'SLV exakt',id FROM food_sources WHERE slug='livsmedelsverket' RETURNING id")).rows[0].id;
    expect(f[0].nutrition.kcal).toBeCloseTo(370); expect(f[0].nutrition.protein_g).toBeNull();
    await db.exec(nordicSql('fineli',f,meta)); await db.exec(nordicSql('fineli',f,meta));
    expect((await db.query("SELECT canonical_food_id FROM foods WHERE external_id='test-1'")).rows[0].canonical_food_id).toBe(slv);
    expect((await asUser(A,"SELECT * FROM search_foods('SLV exakt')")).rows.map((r:any)=>r.id)).toEqual([slv]);
  });
});

describe('offline CSV parsing',()=>{
  it('handles quoted separators/newlines, escaped quotes, CRLF and decimal commas',()=>{
    expect(csv('FOODID;FOODNAME\r\n1;"A; B\nC ""D"""\r\n')).toEqual([{FOODID:'1',FOODNAME:'A; B\nC "D"'}]);
    expect(()=>csv('A\n"missing')).toThrow();
  });
});

import fineliFixture from '../../../../src/lib/__fixtures__/fineli-synthetic.json';
import { simulate, markdown } from '../../../../scripts/simulate-engine.mjs';
import { loadFineli } from '../../../../scripts/fineli.mjs';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
describe('Fineli documented schema',()=>{
  it('maps ten synthetic records without inventing missing nutrients or translating names',()=>{
    const rows=mapFineli(fineliFixture.foods,fineliFixture.values,fineliFixture.names);
    expect(rows).toHaveLength(10);
    expect(rows[0].original_name).toBe('Syntetisk originalpost 1');
    expect(rows[0].name_sv).toBe('HAVREGRYN'); expect(rows[0].name_en).toBe('Oats');
    expect(rows[0].nutrition.kcal).toBeCloseTo(100); expect(rows[0].nutrition.protein_g).toBe(1);
    expect(rows[0].nutrition.fiber_g).toBeNull(); expect(rows[0].nutrition.sodium_mg).toBe(0);
  });
  it('reads the local CSV cache and metadata through the CLI adapter path',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'fineli-test-'));
    try {
      await writeFile(join(dir,'food.csv'),'FOODID;FOODNAME\r\n1;FOOD\r\n');
      await writeFile(join(dir,'component_value.csv'),'FOODID;EUFDNAME;BESTLOC\r\n1;ENERC;418,4\r\n1;PROT;10\r\n');
      await writeFile(join(dir,'metadata.json'),JSON.stringify({version:'test',fetched_at:'2026-12-16T00:00:00Z'}));
      const sql=await loadFineli(dir);
      expect(sql).toContain("'fineli'"); expect(sql).toContain('protein_g=10'); expect(sql).toContain('fiber_g=NULL');
    } finally {await rm(dir,{recursive:true,force:true});}
  });
});
(process.env.PGLITE_MODULE ? describe : describe.skip)('simulation from local seed and JSON dump',()=>{
  it('includes all fifteen available seed recipes, thirty changes and three complete day examples',async()=>{
    const db=await createEngineDb();
    try {
      const result=await simulate(db,null);
      expect(result.recipes).toHaveLength(15);
      const report=markdown(result);
      expect(report).toContain('Typisk'); expect(report).toContain('Proteinrik'); expect(report).toContain('Snabbmat');
      expect(report).not.toContain('Ofullständigt underlag.');
      expect(report).toContain('| Balanserad | 1500 |'); expect(report).toContain('| Sötsaker | 2200 |');
      const dump=await simulate(db,{foods:[{name:'Dump test',category:'test',zero_point:false,nutrition:{kcal:100,per_amount:100}}],recipes:[{name:'Dump recept',servings:2,ingredients:[{food_index:0,weight_g:200}]}]});
      expect(dump.foods).toHaveLength(1); expect(dump.recipes[0].v1).toBe(3);
    } finally {await db.close();}
  });
});
