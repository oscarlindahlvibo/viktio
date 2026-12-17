// Ephemeral local PostgreSQL only. No credentials, network or production writes.
import assert from 'node:assert/strict';
import { readFile,readdir,writeFile } from 'node:fs/promises';
import { readCorpus } from './compute.mjs';
const modulePath=process.env.PGLITE_MODULE;
if(!modulePath)throw Error('Ange PGLITE_MODULE till en installation utanför worktree');
const { PGlite }=await import(modulePath);
const { pg_trgm }=await import(modulePath.replace(/index\.js$/,'contrib/pg_trgm.js'));
const db=new PGlite({extensions:{pg_trgm}});
const checks=[];
const count=async(sql,params=[])=>Number((await db.query(sql,params)).rows[0].n);
const role=async(name,sql,params=[])=>{await db.exec(`SET ROLE ${name}`);try{return await db.query(sql,params);}finally{await db.exec('RESET ROLE');}};
try{
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
 CREATE SCHEMA auth; CREATE SCHEMA extensions; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text);
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT NULLIF(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 GRANT USAGE ON SCHEMA public,auth,extensions TO anon,authenticated,service_role;
 CREATE SCHEMA storage;
 CREATE TABLE storage.buckets(id text PRIMARY KEY,name text NOT NULL,public boolean NOT NULL DEFAULT false);
 CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text NOT NULL REFERENCES storage.buckets(id),name text NOT NULL,UNIQUE(bucket_id,name));
 ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
 GRANT USAGE ON SCHEMA storage TO anon,authenticated,service_role;
 GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO anon,authenticated,service_role;
 -- Intentionally broad legacy policy: new restrictive guards must still prevent public writes.
 CREATE POLICY legacy_wide_policy ON storage.objects FOR ALL TO anon,authenticated USING(true) WITH CHECK(true);
 INSERT INTO storage.buckets(id,name,public) VALUES('other','other',true);`);
 const files=(await readdir('supabase/migrations')).filter(f=>f.endsWith('.sql')&&Number(f.match(/_(\d{4})_/)?.[1])<=16).sort();
 assert.equal(files.length,16);
 for(const f of files)await db.exec(await readFile(`supabase/migrations/${f}`,'utf8'));
 // 0019 only replaces calibrate_v2 (dried legumes, egg yolk); the cached recipe points use that rule.
 await db.exec(await readFile('supabase/migrations/20261221100000_0019_torra_baljvaxter.sql','utf8'));
 const oldRecipes=(await db.query('SELECT to_jsonb(r) row FROM recipes r ORDER BY id')).rows;
 const oldIngredients=(await db.query('SELECT to_jsonb(i) row FROM recipe_ingredients i ORDER BY id')).rows;
 const migration=await readFile('supabase/migrations/20261220100000_0017_recept.sql','utf8');
 await db.exec(`BEGIN;${migration}COMMIT;`);
 const getNew=async()=>({recipes:(await db.query("SELECT to_jsonb(r)-'updated_at' row FROM recipes r WHERE slug IS NOT NULL ORDER BY id")).rows,
 ingredients:(await db.query('SELECT to_jsonb(i) row FROM recipe_ingredients i JOIN recipes r ON r.id=i.recipe_id WHERE r.slug IS NOT NULL ORDER BY i.id')).rows});
 const first=await getNew();
 await db.exec(`BEGIN;${migration}COMMIT;`);
 assert.deepEqual(await getNew(),first);
 // New nullable columns alter row JSON, so compare only the original fields.
 const oldKeys=Object.keys(oldRecipes[0].row);
 const oldAfter=(await db.query('SELECT to_jsonb(r) row FROM recipes r WHERE slug IS NULL ORDER BY id')).rows.map(({row})=>({row:Object.fromEntries(oldKeys.map(k=>[k,row[k]]))}));
 assert.deepEqual(oldAfter,oldRecipes);
 assert.deepEqual((await db.query('SELECT to_jsonb(i) row FROM recipe_ingredients i JOIN recipes r ON r.id=i.recipe_id WHERE r.slug IS NULL ORDER BY i.id')).rows,oldIngredients);
 checks.push(`0001–0016 i ordning; 0017 i två separata transaktioner; ${oldRecipes.length} äldre recept och deras ingredienser oförändrade; stabila nya rader och UUID:n`);
 assert.equal(await count('SELECT count(*) n FROM recipes WHERE slug IS NOT NULL'),382);
 assert.equal(await count("SELECT count(*) n FROM recipes l JOIN recipes c ON c.id=l.variant_of WHERE l.variant_kind='lighter' AND c.variant_kind='classic' AND l.slug=c.slug||'-lattare' AND l.image_url=c.image_url"),182);
 assert.equal(await count("SELECT count(*) n FROM recipes r JOIN recipe_sources s ON s.id=r.source_id WHERE r.slug IS NOT NULL AND s.slug='viktio' AND r.status='verified' AND r.visibility='public'"),382);
 assert.equal(await count("SELECT count(*) n FROM recipes WHERE slug IS NOT NULL AND (cardinality(steps)<4 OR cardinality(steps)>8 OR (variant_kind='lighter' AND coalesce(lighter_summary,'')=''))"),0);
 await assert.rejects(db.exec("INSERT INTO recipes(name,variant_kind) VALUES('bad','invalid')"));
 await assert.rejects(db.exec("INSERT INTO recipes(name,slug) VALUES('duplicate','kalops')"));
 checks.push('382 recept, 182 variantkopplingar, gemensamma bildadresser, källa/status/synlighet, steg, sammanfattningar, unik slug och variant-check');
 await db.exec('GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;');
 assert.equal(Number((await role('anon',"SELECT count(*) n FROM recipes WHERE slug IS NOT NULL")).rows[0].n),382);
 assert.equal((await db.query("SELECT public FROM storage.buckets WHERE id='media'")).rows[0].public,true);
 await role('service_role',"INSERT INTO storage.objects(bucket_id,name) VALUES('media','recipes/test.webp')");
 assert.equal(Number((await role('anon',"SELECT count(*) n FROM storage.objects WHERE bucket_id='media'")).rows[0].n),1);
 for(const r of ['anon','authenticated']){
  await assert.rejects(role(r,"INSERT INTO storage.objects(bucket_id,name) VALUES('media','unauthorized.webp')"));
  assert.equal((await role(r,"UPDATE storage.objects SET name='stolen.webp' WHERE bucket_id='media' RETURNING id")).rows.length,0);
  assert.equal((await role(r,"DELETE FROM storage.objects WHERE bucket_id='media' RETURNING id")).rows.length,0);
  await role(r,"INSERT INTO storage.objects(bucket_id,name) VALUES('other',$1)",[r+'.webp']);
  await assert.rejects(role(r,"UPDATE storage.objects SET bucket_id='media' WHERE bucket_id='other' AND name=$1",[r+'.webp']));
 }
 assert.equal((await role('service_role',"UPDATE storage.objects SET name='recipes/updated.webp' WHERE bucket_id='media' RETURNING id")).rows.length,1);
 assert.equal((await role('service_role',"DELETE FROM storage.objects WHERE bucket_id='media' RETURNING id")).rows.length,1);
 checks.push('Publik bucket och anonym recept-/objektläsning; INSERT/UPDATE/DELETE samt flytt in i media nekas för anon/authenticated även med bred äldre policy; service_role kan skriva/ändra/radera');
 await db.exec('BEGIN; UPDATE storage.buckets SET public=false WHERE id=\'media\';');
 await assert.rejects(db.exec(migration),/private/); await db.exec('ROLLBACK;');
 checks.push('Befintlig privat media-bucket avbryter med tydligt fel i stället för att exponera äldre innehåll');
 // Import only the captured real ingredient references into the ephemeral DB for SQL/TS parity.
 const snapshot=JSON.parse(await readFile('data/recipes/_reference/foods.json','utf8'));
 for(const f of snapshot.foods){
  let category=null;
  if(f.food_categories?.slug){const rows=await db.query('SELECT id FROM food_categories WHERE slug=$1',[f.food_categories.slug]);assert.ok(rows.rows.length,f.food_categories.slug);category=rows.rows[0].id;}
  await db.query(`INSERT INTO foods(id,name,zero_point,category_id) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET name=excluded.name,zero_point=excluded.zero_point,category_id=excluded.category_id`,[f.id,f.name,f.zero_point,category]);
  await db.query('DELETE FROM food_nutrition WHERE food_id=$1',[f.id]);
  for(const n of f.food_nutrition){
   const keys=['id','food_id','kcal','protein_g','carbohydrate_g','sugar_g','fat_g','saturated_fat_g','fiber_g','sodium_mg','salt_g','per_amount','unit','created_at','added_sugar_g'];
   await db.query(`INSERT INTO food_nutrition(${keys.join(',')}) VALUES(${keys.map((_,i)=>'$'+(i+1)).join(',')}) ON CONFLICT(id) DO UPDATE SET ${keys.filter(k=>k!=='id').map(k=>`${k}=excluded.${k}`).join(',')}`,keys.map(k=>n[k]??null));
  }
 }
 await db.exec("UPDATE point_engine_versions SET is_active=false WHERE is_active; UPDATE point_engine_versions SET is_active=true WHERE version='v2';");
 const corpus=await readCorpus(),computed=JSON.parse(await readFile('data/recipes/_reference/computed.json','utf8'));
 const ids=(await db.query('SELECT slug,id FROM recipes WHERE slug IS NOT NULL')).rows;
 const idBySlug=new Map(ids.map(r=>[r.slug,r.id]));let ingredientCount=0;
 for(const r of corpus){
  for(const kind of ['classic','lighter']){
   const v=r[kind];if(!v)continue;
   const id=idBySlug.get(r.slug+(kind==='lighter'?'-lattare':''));
   const rows=(await db.query('SELECT id,raw_text FROM recipe_ingredients WHERE recipe_id=$1',[id])).rows;
   // Reuse the production matcher; use the recorded read-only RPC result as its deterministic input.
   const adapter={rpc:async(name,p)=>{
    if(name==='apply_ingredient_match'){await db.query('SELECT apply_ingredient_match($1,$2,$3,$4,$5,$6)',[p.p_ingredient_id,p.p_food_id,p.p_amount,p.p_unit,p.p_weight_g,p.p_confidence]);return {error:null};}
    throw Error('Unexpected RPC '+name);
   }};
   for(const i of rows){const m=snapshot.matches[i.raw_text];assert.ok(m,i.raw_text);await adapter.rpc('apply_ingredient_match',Object.fromEntries([['p_ingredient_id',i.id],...Object.entries(m).map(([k,v])=>['p_'+k,v])]));ingredientCount++;}
   await db.query('SELECT recalculate_recipe($1)',[id]);
   const actual=(await db.query('SELECT * FROM recipes WHERE id=$1',[id])).rows[0];
   const expected=computed.recipes.find(c=>c.slug===r.slug)[kind];
   assert.equal(Number(actual.unmatched_count),0,r.slug);
   assert.ok(Math.abs(Number(actual.total_points)-expected.lines.reduce((a,i)=>a+i.points,0))<1e-6,r.slug+' total points');
   for(const [dbkey,key]of Object.entries({kcal_per_serving:'kcal',protein_per_serving:'protein_g',carbs_per_serving:'carbohydrate_g',fat_per_serving:'fat_g',fiber_per_serving:'fiber_g'}))assert.ok(Math.abs(Number(actual[dbkey])-expected.per_serving[key])<.051,`${r.slug} ${kind} ${dbkey}: SQL ${actual[dbkey]} / TS ${expected.per_serving[key]}`);
  }
 }
 checks.push(`SQL apply_ingredient_match + recalculate_recipe med verklig sparad katalognäring (SLV och Viktio): ${ingredientCount} ingrediensrader, alla 382 recept, 0 omatchade; poängsummering och fem näringsfält mot TypeScript-rapporten`);
 const beforeRematchRerun=await getNew();
 const user='00000000-0000-4000-8000-000000000717';
 await db.query('INSERT INTO auth.users(id) VALUES($1)',[user]);
 const firstIng=(await db.query('SELECT i.id,i.food_id,i.weight_g,i.raw_text FROM recipe_ingredients i JOIN recipes r ON r.id=i.recipe_id WHERE r.slug IS NOT NULL AND i.food_id IS NOT NULL LIMIT 1')).rows[0];
 await db.query('INSERT INTO ingredient_mappings(user_id,ingredient_id,food_id,weight_g,raw_text) VALUES($1,$2,$3,$4,$5)',[user,firstIng.id,firstIng.food_id,firstIng.weight_g,firstIng.raw_text]);
 await db.exec(`BEGIN;${migration}COMMIT;`);
 assert.deepEqual(await getNew(),beforeRematchRerun);
 assert.equal(await count('SELECT count(*) n FROM ingredient_mappings WHERE ingredient_id=$1',[firstIng.id]),1);
 checks.push('Extra återkörning efter lokal matchning bevarar beräkningar, matchade vikter, UUID:n och personlig ingrediensrättning');
 const report='# SQL-validering 0017\n\n'+checks.map(c=>'- '+c).join('\n')+'\n\nPGlite med riktig pg_trgm. Stubbar: Supabase-roller, auth.users/auth.uid(), storage.buckets/storage.objects och API-standardgrants. Lagringsobjektens RLS körs på riktigt i PostgreSQL; Storage HTTP/uppladdning, Deno och flera samtidiga databassessioner ingår inte. Endast minnesdatabas användes.\n';
 await writeFile('docs/recept/sql-validering.md',report);
 console.log(report);
}finally{await db.close();}
