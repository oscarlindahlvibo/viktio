import { productRange } from './calibration-ranges.mjs';
import { calibrationDays } from './calibration-days.mjs';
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
    const golden=JSON.parse(await readFile('src/lib/__fixtures__/golden-foods-v2.json','utf8'));
    foods.push(...golden.cases.map(f=>({...f,golden:true,zero_point:false})));
  }
  const results=[];
  for(const f of foods) {
    const n=f.nutrition ?? {};
    const {rows:[r]}=await db.query(`SELECT
      food_points_100g_v(jsonb_populate_record(NULL::food_nutrition,$1::jsonb),'v1')::float8 v1,
      food_v2_points(jsonb_populate_record(NULL::food_nutrition,$1::jsonb),$2,$3)::float8 v2`,[JSON.stringify(n),f.category??'',f.name]);
    if(f.zero_point) r.v1=0; else if(f.manual_points!=null) r.v1=Number(f.manual_points);
    const rawV2=r.v2;
    r.v1=r.v1==null?null:Math.round(r.v1*10)/10;
    r.v2=r.v2==null?null:Math.round(r.v2*10)/10;
    results.push({...f,...r,rawV2,delta:r.v1==null || r.v2==null ? null : r.v2-r.v1});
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
  const lines=['# Simulering av kalibrerad v2 (0016)','',
    'Lokalt PGlite-underlag: checkoutens seeddata + syntetiska golden-fall. Ingen produktionsdump, klinisk bedömning eller kostrekommendation. Specialfallet ”Mjölk med noll kalorikoefficient” använder här vanliga versionsregler; namnet är ett äldre testnamn. Kategorierna styr produktintervall enligt 0016. Saknat tillsatt socker bidrar med 0, så underlaget prövar inte hela effekten av den nya sockerkoefficienten. Beloppen är poäng per 100 g om inget annat anges.',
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
  lines.push('', '## Varje seedvara', '', '| Vara | Kategori | v2 | Intervall |', '|---|---|---:|---|');
  for(const f of foods.filter(f=>!f.golden)) lines.push(`| ${f.name} | ${f.category??'okänd'} | ${fmt(f.v2)} | ${productRange(f)?.join('–')??'Ej beslutat intervall'} |`);
  lines.push('', '## Varje golden-vara mot sitt intervall', '',
    '| Vara | Kategori | v2 | Intervall |', '|---|---|---:|---|');
  for (const f of foods.filter(f=>f.golden)) lines.push(`| ${f.name} | ${f.category||'okänd/blandad'} | ${fmt(f.v2)} | ${f.range.join('–')} |`);
  if(foods.some(f=>f.golden)) {
    const days=calibrationDays(foods);
    lines.push('', '## Fem exempeldagar vid tre kalorimål', '',
      'V2-budget = avrunda(max(1 500, kalorimål) × 0,027). Golvet blir 41 poäng; inget övre poängtak som bryter sambandet med kalorimålet. V1 behåller 23–60. Veckopool = avrunda(dagsbudget × 40 %). Det är produktkalibrering och syntetiska räkneexempel, inte individanpassade kostråd.', '',
      '| Dag | kcal | Poäng | Budget | Andel | Veckopool |', '|---|---:|---:|---:|---:|---:|');
    for(const d of days) lines.push(`| ${d.name} | ${d.kcal} | ${fmt(d.points)} | ${d.budget} | ${fmt(d.percent)} % | ${Math.round(d.budget*.4)} |`);
    lines.push('', 'Alla mängder skalas tillsammans till exakt kalorimål med oavrundade gram. Poäng avrundas per loggrad till en decimal. Tabellen visar avrundade gram; summering av dessa kan därför avvika något. Balanserad motsvarar tidigare Typisk. Samtliga tre balanserade dagar ligger inom målet 85–90 %, och snabbmat/sötsaker inom 120–140 %. Proteinrik och vegetarisk är billigare och krävs inte för att hålla budget.', '');
    for(const d of days) {
      lines.push(`### ${d.name}, ${d.kcal} kcal`, '', '| Måltid | Vara | Gram |', '|---|---|---:|');
      for(const row of d.rows) lines.push(`| ${row.meal} | ${row.food.name} | ${fmt(row.grams)} |`);
      lines.push('');
    }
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
