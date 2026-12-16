// Usage: node scripts/matvaretabellen.mjs <cache-dir> > reviewed-import.sql
// Cache: foods-nb.json + foods-en.json from official API, metadata.json {version,fetched_at}.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fields, number, nordicSql } from './nordic-common.mjs';
const ids={Protein:'protein_g',Karbo:'carbohydrate_g','Mono+Di':'sugar_g',Fett:'fat_g',Mettet:'saturated_fat_g',Fiber:'fiber_g',Na:'sodium_mg',Sukker:'added_sugar_g'};
export function mapMatvaretabellen(nb,en) {
  const english=new Map(en.foods.map(f=>[f.foodId,f.foodName]));
  return nb.foods.map(f=>{
    const nutrition=Object.fromEntries(fields.map(k=>[k,null]));
    if(f.calories?.unit==='kcal') nutrition.kcal=number(f.calories.quantity);
    else if(f.energy?.unit==='kJ' && number(f.energy.quantity)!=null) nutrition.kcal=number(f.energy.quantity)/4.184;
    for(const n of f.constituents ?? []) {
      const field=ids[n.nutrientId]; if(!field) continue;
      const expected=field==='sodium_mg'?'mg':'g';
      if(n.unit===expected) nutrition[field]=number(n.quantity);
    }
    return {id:f.foodId,original_name:f.foodName,name_en:english.get(f.foodId) ?? null,nutrition};
  });
}
export async function loadMatvaretabellen(dir) {
  const [nb,en,meta]=await Promise.all(['foods-nb.json','foods-en.json','metadata.json'].map(async f=>JSON.parse(await readFile(join(dir,f),'utf8'))));
  return nordicSql('matvaretabellen',mapMatvaretabellen(nb,en),meta);
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  if(!process.argv[2]) throw new Error('Ange lokal cache-katalog');
  process.stdout.write(await loadMatvaretabellen(process.argv[2]));
}
