import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import golden from '../__fixtures__/golden-foods-v2.json';
import { calculatePointsPer100g, DEFAULT_CONFIG, V2_CONFIG, setPointEngineConfig } from '../points';
import { foodLogPoints, mapExternalFood, mapLocalFood } from '../food-log';
import { calculateDailyPoints, calculateWeeklyPoints } from '../health';
import { computeGoals } from '../goals';
import { createEngineDb } from '../../../scripts/engine-db.mjs';
import { simulate } from '../../../scripts/simulate-engine.mjs';
import { calibrationDays } from '../../../scripts/calibration-days.mjs';
import { productRange } from '../../../scripts/calibration-ranges.mjs';

it.each(golden.cases)('$name: independent v2 value and product interval', c => {
  const points = calculatePointsPer100g({ id: '', food_id: '', ...c.nutrition }, false, 0, V2_CONFIG,
    { category: c.category, name: c.name });
  expect(points).toBe(c.expected);
  expect(points).toBeGreaterThanOrEqual(c.range[0]);
  expect(points).toBeLessThanOrEqual(c.range[1]);
});
it('preserves metadata and applies manual points only with v1', () => {
  const c = golden.cases.find(c=>c.name==='Broccoli')!;
  const nutrition = { ...c.nutrition, food_category: c.category, food_name: c.name, added_sugar_g: 2 };
  const mapped = mapLocalFood({id:'local',name:c.name,brand:null,barcode:null,package_size:null,image_url:null,
    zero_point:true,status:'verified',serving_description:null,nutrition:[nutrition],source_version:'2026',source_fetched_at:'2026-12-16'});
  expect(mapped.nutrition).toMatchObject(nutrition);
  expect(mapped.source_version).toBe('2026');
  expect(foodLogPoints(nutrition,100,true,9,V2_CONFIG)).toBe(0);
  const ordinary = { ...nutrition, food_category: '', food_name: 'Okategoriserad' };
  expect(foodLogPoints(ordinary,100,false,9,DEFAULT_CONFIG)).toBe(9);
  expect(foodLogPoints(ordinary,100,false,9,V2_CONFIG)).not.toBe(9);
  expect(foodLogPoints({ ...ordinary, kcal: 0 },200,false,9,V2_CONFIG)).toBe(0);
  expect(foodLogPoints({ ...ordinary, kcal: null },100,false,9,V2_CONFIG)).toBeNull();
  const external = mapExternalFood({ ...ordinary, name:'OFF',brand:null,barcode:'123',package_size:null,image_url:null,
    serving_description:null,source:'openfoodfacts',source_version:'v',source_fetched_at:'now',serving_size_g:80 });
  expect(external).toMatchObject({source:'openfoodfacts',source_version:'v',source_fetched_at:'now',serving_size_g:80});
  expect(external.nutrition?.food_category).toBeUndefined();
});
it('versions budgets and new goals, retains the calorie floor and 40% pool', () => {
  expect([1500,1800,2200].map(k=>calculateDailyPoints(k,'v2'))).toEqual([41,49,59]);
  expect(calculateDailyPoints(1200,'v2')).toBe(41);
  expect(calculateDailyPoints(4000,'v2')).toBe(108);
  expect(calculateDailyPoints(1500,'v1')).toBe(34);
  expect(calculateDailyPoints(4000,'v1')).toBe(60);
  setPointEngineConfig(V2_CONFIG);
  try {
    const goal=computeGoals({sex:'female',dateOfBirth:'1990-01-01',heightCm:160,weightKg:60,activityLevel:'sedentary',pace:'moderate'},new Date(2026,11,16));
    expect(goal).toMatchObject({calorie_target:1500,daily_points_budget:41,weekly_points_pool:16});
  } finally {setPointEngineConfig(DEFAULT_CONFIG);}
  expect(calculateWeeklyPoints(49)).toBe(20);
});

const A='00000000-0000-4000-8000-000000000101', B='00000000-0000-4000-8000-000000000102', ADMIN='00000000-0000-4000-8000-000000000103';
let db:any;
async function asUser(user:string,sql:string,params:unknown[]=[]) {
  await db.exec('SET ROLE authenticated');
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[user]);
  try {return await db.query(sql,params);} finally {await db.exec('RESET ROLE');}
}
(process.env.PGLITE_MODULE ? describe : describe.skip)('0016 after 0001–0015, twice, and complete activation',()=>{
  beforeAll(async()=>{
    db=await createEngineDb(); // Applies 0001–0016 in order, then 0016 a second time.
    await db.query('INSERT INTO auth.users(id) VALUES ($1),($2),($3)',[A,B,ADMIN]);
    await db.query('INSERT INTO app_admins(user_id) VALUES ($1)',[ADMIN]);
    await db.query("INSERT INTO profiles(id,date_of_birth,points_paused,pause_reason) VALUES($1,'1990-01-01',false,NULL),($2,'1990-01-01',true,'user')",[A,B]);
    await db.query('INSERT INTO user_goals(user_id,calorie_target) VALUES($1,1500),($2,1800)',[A,B]);
  });
  afterAll(async()=>{await db?.close();});
  it('every seed food in a decided group meets its product interval and TS agrees with SQL',async()=>{
    const {foods}=await simulate(db);
    expect(foods.filter((f:any)=>!f.golden)).toHaveLength(105);
    for(const f of foods.filter((f:any)=>!f.golden)) {
      const range=productRange(f);
      if(range) {expect(f.v2,f.name).toBeGreaterThanOrEqual(range[0]);expect(f.v2,f.name).toBeLessThanOrEqual(range[1]);}
      const ts=calculatePointsPer100g({id:'',food_id:'',...f.nutrition},f.zero_point,f.manual_points,V2_CONFIG,{category:f.category,name:f.name});
      expect(ts,f.name).toBe(f.v2);
    }
  });
  it('15 days reach exactly their calorie target and satisfy budget decisions',async()=>{
    const days=calibrationDays((await simulate(db)).foods);
    expect(days).toHaveLength(15);
    for(const d of days) {
      const kcal=d.rows.reduce((s:number,r:any)=>s+r.grams*r.food.nutrition.kcal/r.food.nutrition.per_amount,0);
      expect(kcal).toBeCloseTo(d.kcal,8);
      expect(d.budget).toBe(calculateDailyPoints(d.kcal,'v2'));
      if(d.name==='Balanserad') {expect(d.percent).toBeGreaterThanOrEqual(85);expect(d.percent).toBeLessThanOrEqual(90);}
      if(['Snabbmat','Sötsaker'].includes(d.name)) {expect(d.percent).toBeGreaterThanOrEqual(120);expect(d.percent).toBeLessThanOrEqual(140);}
    }
    expect(new Set(days.find((d:any)=>d.name==='Balanserad'&&d.kcal===1500)!.rows.map((r:any)=>r.meal)).size).toBe(4);
  });
  it('rolls back version, goals and recipes together if recalculation fails',async()=>{
    const before=(await db.query('SELECT daily_points_budget FROM user_goals ORDER BY user_id')).rows;
    await db.exec(`CREATE FUNCTION test_fail_calibration() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RAISE EXCEPTION 'rollback calibration';END$$;
      CREATE TRIGGER test_fail_calibration BEFORE UPDATE ON recipes FOR EACH ROW EXECUTE FUNCTION test_fail_calibration();`);
    try {await expect(asUser(ADMIN,"SELECT activate_engine_version('v2')")).rejects.toThrow('rollback calibration');}
    finally {await db.exec('DROP TRIGGER test_fail_calibration ON recipes; DROP FUNCTION test_fail_calibration();');}
    expect((await db.query('SELECT version FROM point_engine_versions WHERE is_active')).rows[0].version).toBe('v1');
    expect((await db.query('SELECT daily_points_budget FROM user_goals ORDER BY user_id')).rows).toEqual(before);
  });
  it('activation rebudgets everyone, updates recipes/plans/saved meals, keeps pause and history, and repeats safely',async()=>{
    const recipe=(await db.query("SELECT id FROM recipes WHERE name='Havregrynsgröt med bär'")).rows[0].id;
    const old=(await asUser(A,"INSERT INTO food_log(user_id,recipe_id,name,meal_type,quantity,unit,points,engine_version_id,logged_at) SELECT $1,$2,'History','lunch',1,'portioner',999,id,'2026-12-15' FROM point_engine_versions WHERE version='v1' RETURNING *",[A,recipe])).rows[0];
    const plan=(await asUser(A,"INSERT INTO meal_plans(user_id,week_start) VALUES($1,'2026-12-14') RETURNING id",[A])).rows[0].id;
    const item=(await asUser(A,"INSERT INTO meal_plan_items(meal_plan_id,day_of_week,meal_type,recipe_id,name,points,diary_rows) VALUES($1,1,'lunch',$2,'Gröt',999,$3) RETURNING id",[plan,recipe,JSON.stringify([{...old,id:undefined}])])).rows[0].id;
    const meal=(await asUser(A,"INSERT INTO saved_meals(user_id,name,total_points) VALUES($1,'Sparad',999) RETURNING id",[A])).rows[0].id;
    await asUser(A,"INSERT INTO saved_meal_items(saved_meal_id,recipe_id,name,points) VALUES($1,$2,'Gröt',999)",[meal,recipe]);
    await expect(asUser(A,"SELECT activate_engine_version('v2')")).rejects.toThrow();
    await expect(asUser(ADMIN,"SELECT activate_engine_version('missing')")).rejects.toThrow();
    await asUser(ADMIN,"SELECT activate_engine_version('v2')");
    expect((await db.query('SELECT daily_points_budget,weekly_points_pool FROM user_goals ORDER BY user_id')).rows).toEqual([
      {daily_points_budget:'41',weekly_points_pool:'16'},{daily_points_budget:'49',weekly_points_pool:'20'}]);
    expect((await db.query('SELECT points_paused,pause_reason FROM profiles WHERE id=$1',[B])).rows[0]).toEqual({points_paused:true,pause_reason:'user'});
    expect((await db.query('SELECT * FROM food_log WHERE id=$1',[old.id])).rows[0]).toEqual(old);
    const engine=(await db.query("SELECT id FROM point_engine_versions WHERE version='v2'")).rows[0].id;
    expect((await db.query('SELECT count(*)::int n FROM recipes WHERE engine_version_id IS DISTINCT FROM $1',[engine])).rows[0].n).toBe(0);
    expect(Number((await db.query('SELECT points FROM meal_plan_items WHERE id=$1',[item])).rows[0].points)).toBeLessThan(999);
    expect(Number((await db.query('SELECT total_points FROM saved_meals WHERE id=$1',[meal])).rows[0].total_points)).toBeLessThan(999);
    const recipeBefore=(await db.query('SELECT id,total_points,engine_version_id FROM recipes ORDER BY id')).rows;
    await asUser(ADMIN,"SELECT activate_engine_version('v2')");
    await db.exec(await readFile('supabase/migrations/20261219100000_0016_kalibrering.sql','utf8'));
    expect((await db.query('SELECT id,total_points,engine_version_id FROM recipes ORDER BY id')).rows).toEqual(recipeBefore);
    expect((await db.query('SELECT * FROM food_log WHERE id=$1',[old.id])).rows[0]).toEqual(old);
    // A genuine new log from an old client is rescored; deliberate historical copying is not.
    const inserted=(await asUser(A,"INSERT INTO food_log(user_id,recipe_id,name,meal_type,quantity,unit,points,engine_version_id) VALUES($1,$2,'New','lunch',1,'portioner',999,$3) RETURNING *",[A,recipe,old.engine_version_id])).rows[0];
    expect(inserted.engine_version_id).toBe(engine);expect(Number(inserted.points)).toBeLessThan(999);
    await asUser(A,"SELECT copy_food_log('2026-12-15','2026-12-16')");
    expect((await asUser(A,"SELECT points,engine_version_id FROM food_log WHERE logged_at='2026-12-16' AND name='History'")).rows).toEqual([{points:'999',engine_version_id:old.engine_version_id}]);
    // Products often lack fiber or other values; only unknown energy may block a new log.
    const partial=(await db.query("INSERT INTO foods(name,status,zero_point) VALUES('Fil utan fiber','imported',false) RETURNING id")).rows[0].id;
    await db.query("INSERT INTO food_nutrition(food_id,kcal,protein_g,carbohydrate_g,fat_g,fiber_g,per_amount,unit) VALUES($1,80,3.1,9.6,2.8,NULL,100,'g')",[partial]);
    const fil=(await asUser(A,"INSERT INTO food_log(user_id,food_id,name,meal_type,quantity,unit,weight_g) VALUES($1,$2,'Fil','snack',200,'g',200) RETURNING kcal,fiber_g,points,engine_version_id",[A,partial])).rows[0];
    expect({kcal:Number(fil.kcal),fiber:Number(fil.fiber_g),engine:fil.engine_version_id}).toEqual({kcal:160,fiber:0,engine});
    expect(Number(fil.points)).toBeGreaterThan(0);
    const unknown=(await db.query("INSERT INTO foods(name,status,zero_point) VALUES('Okänd energi','imported',false) RETURNING id")).rows[0].id;
    await db.query("INSERT INTO food_nutrition(food_id,kcal,protein_g,per_amount,unit) VALUES($1,NULL,3,100,'g')",[unknown]);
    await expect(asUser(A,"INSERT INTO food_log(user_id,food_id,name,meal_type,quantity,unit,weight_g) VALUES($1,$2,'X','snack',100,'g',100)",[A,unknown])).rejects.toThrow(/energivärde/);
    await asUser(A,'INSERT INTO user_goals(user_id,calorie_target,daily_points_budget) VALUES($1,1200,1)',[A]);
    expect((await db.query('SELECT calorie_target,daily_points_budget FROM user_goals WHERE user_id=$1 ORDER BY created_at DESC',[A])).rows[0]).toEqual({calorie_target:'1500',daily_points_budget:'41'});
  });
  it('rebuilds personal plan rows, validates nutrition metadata and supports a consistent return to v1',async()=>{
    const ingredient=(await db.query("SELECT i.id,i.food_id FROM recipe_ingredients i JOIN recipes r ON r.id=i.recipe_id WHERE r.name='Havregrynsgröt med bär' AND i.weight_g>0 ORDER BY i.weight_g DESC LIMIT 1")).rows[0];
    const item=(await db.query('SELECT id FROM meal_plan_items LIMIT 1')).rows[0].id;
    await asUser(A,'SELECT save_ingredient_correction($1,$2,300)',[ingredient.id,ingredient.food_id]);
    const refreshed=(await asUser(A,'SELECT refresh_meal_plan_item($1) p',[item])).rows[0].p;
    expect(refreshed.diary_rows[0].nutrition_snapshot.ingredients.some((i:any)=>i.corrected)).toBe(true);
    expect((await asUser(B,'SELECT refresh_meal_plan_item($1) p',[item])).rows[0].p).toBeNull();
    const food=(await asUser(A,"INSERT INTO foods(name,created_by,category_id) SELECT 'Egen broccoli',$1,id FROM food_categories WHERE slug='gronsaker' RETURNING id",[A])).rows[0].id;
    await asUser(A,"INSERT INTO food_nutrition(food_id,kcal,food_category) VALUES($1,34,'frukt')",[food]);
    expect((await asUser(A,'SELECT food_category,food_name FROM food_nutrition WHERE food_id=$1',[food])).rows[0])
      .toEqual({food_category:'gronsaker',food_name:'Egen broccoli'});
    expect((await asUser(A,"SELECT food_points_100g_v(n,'v2')::float8 p FROM food_nutrition n WHERE food_id=$1",[food])).rows[0].p).toBe(0);
    const history=(await db.query('SELECT id,points,engine_version_id FROM food_log ORDER BY id')).rows;
    await asUser(ADMIN,"SELECT activate_engine_version('v1')");
    expect((await db.query('SELECT version FROM point_engine_versions WHERE is_active')).rows[0].version).toBe('v1');
    expect((await db.query('SELECT daily_points_budget FROM user_goals WHERE user_id=$1',[B])).rows[0].daily_points_budget).toBe('41');
    expect((await db.query('SELECT id,points,engine_version_id FROM food_log ORDER BY id')).rows).toEqual(history);
    const plan=(await db.query('SELECT diary_rows FROM meal_plan_items WHERE id=$1',[item])).rows[0];
    const v1=(await db.query("SELECT id FROM point_engine_versions WHERE version='v1'")).rows[0].id;
    expect(plan.diary_rows[0].engine_version_id).toBe(v1);
    await asUser(ADMIN,"SELECT activate_engine_version('v2')");
    expect((await db.query('SELECT daily_points_budget FROM user_goals WHERE user_id=$1',[B])).rows[0].daily_points_budget).toBe('49');
  });
  it('rejects unreconstructable legacy templates and rolls back activation completely',async()=>{
    const plan=(await db.query('SELECT id FROM meal_plans LIMIT 1')).rows[0].id;
    await db.exec('ALTER TABLE meal_plan_items DISABLE TRIGGER calibrated_plan_snapshot');
    let id;
    try {id=(await db.query("INSERT INTO meal_plan_items(meal_plan_id,day_of_week,meal_type,name,points) VALUES($1,0,'breakfast','Äldre fritext',9) RETURNING id",[plan])).rows[0].id;}
    finally {await db.exec('ALTER TABLE meal_plan_items ENABLE TRIGGER calibrated_plan_snapshot');}
    try {
      await expect(asUser(ADMIN,"SELECT activate_engine_version('v1')")).rejects.toThrow('saknar beräkningsunderlag');
      expect((await db.query('SELECT version FROM point_engine_versions WHERE is_active')).rows[0].version).toBe('v2');
      expect((await db.query('SELECT daily_points_budget FROM user_goals WHERE user_id=$1',[B])).rows[0].daily_points_budget).toBe('49');
    } finally {await db.query('DELETE FROM meal_plan_items WHERE id=$1',[id]);}
  });

  it('does not disclose another owner’s private recipe while activation runs with elevated rights',async()=>{
    const recipe=(await asUser(B,"INSERT INTO recipes(name,created_by,visibility) VALUES('B privat',$1,'private') RETURNING id",[B])).rows[0].id;
    await db.exec('ALTER TABLE meal_plan_items DISABLE TRIGGER calibrated_plan_snapshot');
    const plan=(await db.query('SELECT id FROM meal_plans LIMIT 1')).rows[0].id;
    let id;
    try {id=(await db.query("INSERT INTO meal_plan_items(meal_plan_id,day_of_week,meal_type,recipe_id,name) VALUES($1,1,'lunch',$2,'Felaktig äldre referens') RETURNING id",[plan,recipe])).rows[0].id;}
    finally {await db.exec('ALTER TABLE meal_plan_items ENABLE TRIGGER calibrated_plan_snapshot');}
    try {
      await expect(asUser(ADMIN,"SELECT activate_engine_version('v2')")).rejects.toThrow('Receptet kunde inte läsas');
      expect((await db.query('SELECT diary_rows FROM meal_plan_items WHERE id=$1',[id])).rows[0].diary_rows).toBeNull();
    } finally {await db.query('DELETE FROM meal_plan_items WHERE id=$1',[id]);}
  });

});
