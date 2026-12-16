// Usage: node scripts/fineli.mjs <unpacked-cache-dir> > reviewed-import.sql
// Official Release 20 CSV: food.csv, component_value.csv; optional foodname.csv (language codes EN/SV).
// metadata.json: {version,fetched_at}. CSV encoding windows-1252, delimiter ;.
// Language exports can also be supplied as food_en.csv / food_sv.csv (same FOODID/FOODNAME schema).
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fields, number, readCsv, nordicSql } from './nordic-common.mjs';
const codes={ENERC:'kcal',PROT:'protein_g',PROCNT:'protein_g',CHOAVL:'carbohydrate_g',SUGAR:'sugar_g',FAT:'fat_g',FASAT:'saturated_fat_g',FIBT:'fiber_g',FIBC:'fiber_g',NA:'sodium_mg',SUGADD:'added_sugar_g'};
export function mapFineli(foods,values,names=[],english=[],swedish=[]) {
  const nutrients=new Map();
  const specificFiber=new Set(values.filter(n=>n.EUFDNAME==='FIBC').map(n=>n.FOODID));
  const translations=new Map(names.map(n=>[`${n.FOODID}:${String(n.LANG ?? n.LANGUAGE ?? n.LANGCODE).toUpperCase()}`,n.FOODNAME]));
  const enNames=new Map(english.map(n=>[n.FOODID,n.FOODNAME]));
  const svNames=new Map(swedish.map(n=>[n.FOODID,n.FOODNAME]));
  for(const n of values) {
    const field=codes[n.EUFDNAME]; if(!field) continue;
    const row=nutrients.get(n.FOODID) ?? Object.fromEntries(fields.map(k=>[k,null]));
    if(n.EUFDNAME==='FIBT' && specificFiber.has(n.FOODID)) continue;
    const value=number(n.BESTLOC);
    // Fineli ENERC is kJ/100g; other selected macros g, sodium mg (official component definitions).
    row[field]=field==='kcal' && value!=null ? value/4.184 : value;
    nutrients.set(n.FOODID,row);
  }
  const getName=(id,lang)=>translations.get(`${id}:${lang}`) ?? null;
  return foods.map(f=>({id:f.FOODID,original_name:f.FOODNAME,
    name_en:enNames.get(f.FOODID) ?? getName(f.FOODID,'EN'),
    name_sv:svNames.get(f.FOODID) ?? getName(f.FOODID,'SV'),
    nutrition:nutrients.get(f.FOODID) ?? Object.fromEntries(fields.map(k=>[k,null]))}));
}
export async function loadFineli(dir) {
  const [food,value,names,en,sv,meta]=await Promise.all([
    readCsv(dir,'food.csv'),readCsv(dir,'component_value.csv'),readCsv(dir,'foodname.csv',true),
    readCsv(dir,'food_en.csv',true),readCsv(dir,'food_sv.csv',true),
    readFile(join(dir,'metadata.json'),'utf8').then(JSON.parse),
  ]);
  return nordicSql('fineli',mapFineli(food,value,names,en,sv),meta);
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  if(!process.argv[2]) throw new Error('Ange lokal cache-katalog');
  process.stdout.write(await loadFineli(process.argv[2]));
}
