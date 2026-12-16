// Offline adapters only print reviewable SQL; they never connect to a server.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
export const fields = ['kcal','protein_g','carbohydrate_g','sugar_g','fat_g','saturated_fat_g','fiber_g','sodium_mg','added_sugar_g'];
export function number(value) {
  if (value == null || String(value).trim() === '' || !['number','string'].includes(typeof value)) return null;
  const n = Number(String(value).replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
}
export function csv(text) {
  // RFC4180 quoted fields, semicolon delimiter and CRLF, including newlines inside quotes.
  const rows=[]; let row=[], cell='', quoted=false;
  for(let i=0;i<text.length;i++) {
    const c=text[i];
    if(c==='"') { if(quoted && text[i+1]==='"') { cell+='"'; i++; } else quoted=!quoted; }
    else if(!quoted && (c===';' || c==='\n')) { row.push(cell.replace(/\r$/,'')); cell=''; if(c==='\n') { rows.push(row); row=[]; } }
    else cell+=c;
  }
  if(quoted) throw new Error('Oavslutat citerat CSV-fält');
  if(cell || row.length) { row.push(cell.replace(/\r$/,'')); rows.push(row); }
  const headers=(rows.shift() ?? []).map(h=>h.replace(/^\uFEFF/,'').trim().toUpperCase());
  return rows.filter(r=>r.some(Boolean)).map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i] ?? ''])));
}
export async function readCsv(dir,file,optional=false) {
  try { return csv(new TextDecoder('windows-1252').decode(await readFile(join(dir,file)))); }
  catch(e) { if(optional && e.code==='ENOENT') return []; throw e; }
}
const text = v => v == null ? 'NULL' : "'"+String(v).replace(/'/g,"''")+"'";
export function nordicSql(slug, rows, meta) {
  if (!meta.version || !meta.fetched_at || !Number.isFinite(Date.parse(meta.fetched_at))) throw new Error('metadata.json kräver version och fetched_at');
  if (!['fineli','matvaretabellen'].includes(slug)) throw new Error('Okänd källa');
  const seen=new Set();
  for (const r of rows) {
    if (!r.id || !r.original_name || seen.has(String(r.id))) throw new Error('ID/namn saknas eller dubbelt ID');
    seen.add(String(r.id));
  }
  // One upsert per source record; only its own standard nutrition row is updated.
  return `BEGIN;\n`+rows.map(r=>{
    const name=r.name_sv || r.original_name;
    const vals=fields.map(k=>number(r.nutrition[k]));
    return `INSERT INTO foods(name,original_name,name_en,source_id,external_id,source_version,source_fetched_at,status,zero_point,canonical_food_id)
SELECT ${text(name)},${text(r.original_name)},${text(r.name_en)},s.id,${text(r.id)},${text(meta.version)},${text(meta.fetched_at)},'imported',false,
 (SELECT (array_agg(f.id ORDER BY f.id))[1] FROM foods f JOIN food_sources src ON src.id=f.source_id
 WHERE src.slug='livsmedelsverket' AND ${r.name_sv ? `lower(trim(f.name))=lower(trim(${text(r.name_sv)}))` : 'false'} HAVING count(*)=1)
FROM food_sources s WHERE s.slug=${text(slug)}
ON CONFLICT(source_id,external_id) WHERE external_id IS NOT NULL DO UPDATE SET
 name=excluded.name,original_name=excluded.original_name,name_en=excluded.name_en,
 source_version=excluded.source_version,source_fetched_at=excluded.source_fetched_at,
 canonical_food_id=excluded.canonical_food_id;
UPDATE food_nutrition n SET ${fields.map((k,i)=>`${k}=${vals[i] ?? 'NULL'}`).join(',')}
FROM foods f JOIN food_sources s ON s.id=f.source_id WHERE s.slug=${text(slug)} AND f.external_id=${text(r.id)}
 AND n.food_id=f.id AND n.per_amount=100 AND n.unit='g';
INSERT INTO food_nutrition(food_id,per_amount,unit,${fields.join(',')})
SELECT f.id,100,'g',${vals.map(v=>v ?? 'NULL').join(',')} FROM foods f JOIN food_sources s ON s.id=f.source_id
WHERE s.slug=${text(slug)} AND f.external_id=${text(r.id)} AND NOT EXISTS
 (SELECT 1 FROM food_nutrition n WHERE n.food_id=f.id AND n.per_amount=100 AND n.unit='g');`;
  }).join('\n')+`\nUPDATE food_sources SET version=${text(meta.version)},imported_at=now() WHERE slug=${text(slug)};\nCOMMIT;\n`;
}
