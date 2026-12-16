// Offline: PGLITE_MODULE=... node scripts/simulate-engine.mjs [dump.json]
// Dump contract: {foods:[{name,category,zero_point,manual_points,nutrition}],
// recipes:[{name,servings,ingredients:[{food_index,weight_g}]}]}.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createEngineDb } from './engine-db.mjs';
export async function simulate(db,dump) {
  const foods=dump?.foods ?? (await db.query(`SELECT f.id,f.name,c.slug category,f.zero_point,f.manual_points,to_jsonb(n) nutrition
    FROM foods f LEFT JOIN food_categories c ON c.id=f.category_id
    LEFT JOIN LATERAL(SELECT nn.* FROM food_nutrition nn WHERE nn.food_id=f.id ORDER BY (nn.per_amount=100 AND nn.unit='g') DESC,nn.created_at,nn.id LIMIT 1)n ON true ORDER BY f.name`)).rows;
  if(!dump) {
    const golden=JSON.parse(await readFile('src/lib/__fixtures__/golden-foods.json','utf8'));
    foods.push(...golden.cases.filter(f=>f.name!=='Mjölk med noll kalorikoefficient').map(f=>({...f,category:'golden',zero_point:false})));
  }
  if(!dump) foods.push(...[
    {name:'Pizza (syntetisk)',nutrition:{kcal:250,protein_g:11,carbohydrate_g:28,sugar_g:3,fat_g:10,saturated_fat_g:4,fiber_g:2,sodium_mg:600,per_amount:100}},
    {name:'Hamburgare (syntetisk)',nutrition:{kcal:240,protein_g:13,carbohydrate_g:25,sugar_g:5,fat_g:10,saturated_fat_g:4,fiber_g:2,sodium_mg:500,per_amount:100}},
    {name:'Pommes frites (syntetisk)',nutrition:{kcal:310,protein_g:3,carbohydrate_g:41,sugar_g:1,fat_g:15,saturated_fat_g:2,fiber_g:4,sodium_mg:250,per_amount:100}},
  ].map(f=>({...f,category:'syntetisk snabbmat',zero_point:false})));
  const results=[];
  for(const f of foods) {
    const n=f.nutrition ?? {};
    const {rows:[r]}=await db.query(`SELECT round(food_points_100g_v(jsonb_populate_record(NULL::food_nutrition,$1::jsonb),'v1'),1)::float8 v1,
      round(food_points_100g_v(jsonb_populate_record(NULL::food_nutrition,$1::jsonb),'v2'),1)::float8 v2`,[JSON.stringify(n)]);
    if(f.zero_point) r.v1=0; else if(f.manual_points!=null) r.v1=Number(f.manual_points);
    if(f.zero_point && ['gronsaker','svamp'].includes(f.category) && !/(potatis|avokado|avocado|oliv)/i.test(f.name)) r.v2=0;
    results.push({...f,...r,delta:r.v1==null || r.v2==null ? null : r.v2-r.v1});
  }
  const recipes=[];
  if(dump) {
    for(const r of dump.recipes ?? []) {
      const sums={v1:0,v2:0};
      for(const i of r.ingredients) for(const v of ['v1','v2']) {
        const p=results[i.food_index]?.[v];
        sums[v]=sums[v]==null || p==null ? null : sums[v]+p*i.weight_g/100;
      }
      recipes.push({name:r.name,v1:sums.v1==null?null:sums.v1/r.servings,v2:sums.v2==null?null:sums.v2/r.servings});
    }
  } else recipes.push(...(await db.query(`SELECT r.name,r.servings,
    sum(round(food_score_v(i.food_id,'v1')*i.weight_g/100,1))/greatest(r.servings,1) v1,
    sum(round(food_score_v(i.food_id,'v2')*i.weight_g/100,1))/greatest(r.servings,1) v2
    FROM recipes r JOIN recipe_ingredients i ON i.recipe_id=r.id WHERE r.created_by IS NULL
    GROUP BY r.id ORDER BY r.name`)).rows.map(r=>({...r,v1:Number(r.v1),v2:Number(r.v2)})));
  return {foods:results,recipes};
}
const fmt=v=>v==null?'Okänt':Number(v).toFixed(1);
export function markdown({foods,recipes}) {
  const lines=['# Simulering av v2 (inaktivt förslag)','',
    'Lokalt PGlite-underlag: checkoutens seeddata + syntetiska golden-fall. Ingen produktionsdump, klinisk bedömning eller kostrekommendation. Golden-fallet med tillfälligt nollställd kalorikoefficient ingår inte i fördelningen. Saknat tillsatt socker bidrar med 0, så underlaget prövar inte hela effekten av den nya sockerkoefficienten. Beloppen är poäng per 100 g om inget annat anges.',
    '',`Seedrecept i underlaget: ${recipes.length}. Briefen anger 18; saknade recept läggs inte till som påhittad data.`,
    '','## Fördelning per kategori','','| Kategori | Antal | Medel v1 | Medel v2 | v1: 0 / 0–5 / 5–10 / ≥10 | v2: 0 / 0–5 / 5–10 / ≥10 |','|---|---:|---:|---:|---|---|'];
  const bins=(rs,v)=>[rs.filter(r=>r[v]===0).length,rs.filter(r=>r[v]>0&&r[v]<5).length,rs.filter(r=>r[v]>=5&&r[v]<10).length,rs.filter(r=>r[v]>=10).length].join(' / ');
  for(const c of [...new Set(foods.map(f=>f.category??'okänd'))].sort()) {
    const rows=foods.filter(f=>(f.category??'okänd')===c);
    const avg=v=>{const a=rows.filter(r=>r[v]!=null);return a.length?a.reduce((s,r)=>s+r[v],0)/a.length:null;};
    lines.push(`| ${c} | ${rows.length} | ${fmt(avg('v1'))} | ${fmt(avg('v2'))} | ${bins(rows,'v1')} | ${bins(rows,'v2')} |`);
  }
  lines.push('','## De 30 största förändringarna','','| Vara | v1 | v2 | Förändring |','|---|---:|---:|---:|');
  for(const f of foods.filter(f=>f.delta!=null).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,30))
    lines.push(`| ${f.name.replaceAll('|','/')} | ${fmt(f.v1)} | ${fmt(f.v2)} | ${fmt(f.delta)} |`);
  lines.push('','## Seedrecept, poäng per portion','','| Recept | v1 | v2 |','|---|---:|---:|');
  for(const r of recipes) lines.push(`| ${r.name} | ${fmt(r.v1)} | ${fmt(r.v2)} |`);
  lines.push('','## Tre exempeldagar','','Syntetiska räkneexempel med angivna mängder, inte menyförslag. Saknad vara ger ofullständigt exempel. Budgetformeln ändras inte.','');
  // Use real named golden records; list weights so the examples are reproducible and reviewable.
  const days={Typisk:[['Havregryn',60],['Äpple',150],['Kycklingbröst utan skinn',150],['Ris kokt',200],['Laxfilé',150],['Potatis kokt',250]],
    Proteinrik:[['Ägg',120],['Kvarg',200],['Kycklingbröst utan skinn',200],['Röda linser kokta',200],['Laxfilé',150],['Broccoli',200]],
    Snabbmat:[['Pizza (syntetisk)',350],['Hamburgare (syntetisk)',200],['Pommes frites (syntetisk)',150],['Läsk',330]]};
  for(const [name,items] of Object.entries(days)) {
    let v1=0,v2=0,missing=false;
    lines.push(`### ${name}`,'','| Vara | Gram | v1 | v2 |','|---|---:|---:|---:|');
    for(const [food,weight] of items) {
      const f=foods.find(f=>f.name.toLowerCase()===food.toLowerCase());
      const a=f?.v1==null?null:f.v1*weight/100,b=f?.v2==null?null:f.v2*weight/100;
      if(a==null||b==null) missing=true; else {v1+=a;v2+=b;}
      lines.push(`| ${food} | ${weight} | ${fmt(a)} | ${fmt(b)} |`);
    }
    lines.push('',missing?'Ofullständigt underlag.':`Totalt: v1 ${fmt(v1)}, v2 ${fmt(v2)} poäng.`, '', '| Budget | Kvar v1 | Kvar v2 |','|---:|---:|---:|');
    for(const budget of [23,30,40,50,60]) lines.push(`| ${budget} | ${missing?'Okänt':fmt(budget-v1)} | ${missing?'Okänt':fmt(budget-v2)} |`);
    lines.push('');
  }
  return lines.join('\n')+'\n';
}
if(process.argv[1]?.endsWith('/simulate-engine.mjs')) {
  const db=await createEngineDb();
  try {
    const dump=process.argv[2]?JSON.parse(await readFile(process.argv[2],'utf8')):null;
    const report=markdown(await simulate(db,dump));
    await mkdir('docs',{recursive:true}); await writeFile('docs/simulering-v2.md',report);
    console.log('Skrev docs/simulering-v2.md');
  } finally {await db.close();}
}
