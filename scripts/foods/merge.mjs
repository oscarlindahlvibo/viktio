import { createReadStream, createWriteStream } from 'node:fs';
import { readdir, mkdir, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { normalizeGtin, nutrients, validateFood } from './format.mjs';

export const root = '/tmp/viktio-foods';
export const sources = ['dabas','validoo','openfoodfacts','livsmedelsverket'];
const fields = ['name','brand','quantity','net_amount','net_unit','basis',...nutrients,
  'ingredients_sv','category_hint','image_url'];

export function qualityErrors(r, complete = true) {
  const errors = [];
  const {protein_g:p, carbohydrate_g:c, fat_g:f, kcal:k} = r;
  const energy = 4*p + 4*c + 9*f;
  if ([p,c,f,k].includes(null)) {
    if (complete) errors.push('missing_macros');
    else if (k !== null && energy > k*1.15 + 1e-9) errors.push('energy');
  } else if (Math.abs(k-energy) > k*0.15 + 1e-9) errors.push('energy');
  if (r.basis === '100g' && p+c+f > 100 + 1e-9) errors.push('macros');
  if (r.salt_g > 100) errors.push('salt');
  if (c !== null && r.sugar_g > c) errors.push('sugar');
  if (f !== null && r.saturated_fat_g > f) errors.push('saturated_fat');
  return errors;
}

function origin({source,external_id,license,source_url,fetched_at}) {
  return {source,external_id,license,source_url,fetched_at};
}

export function mergeGroup(rows) {
  const sorted = [...rows].sort((a,b) => sources.indexOf(a.source)-sources.indexOf(b.source)
    || Date.parse(b.fetched_at)-Date.parse(a.fetched_at));
  const first = sorted[0];
  const result = {...origin(first), gtin:first.gtin, field_sources:{}, conflicts:[]};
  const records = new Map();
  for (const field of fields) {
    const candidates = sorted.filter(r => r[field] !== null &&
      (!nutrients.includes(field) || r.basis === first.basis));
    // Never combine a package amount with another record's unit.
    const chosen = ['net_amount','net_unit'].includes(field)
      ? candidates.find(r => r.net_amount !== null && r.net_unit !== null) : candidates[0];
    result[field] = chosen?.[field] ?? null;
    if (chosen) {
      if (!records.has(chosen)) records.set(chosen, records.size);
      result.field_sources[field] = records.get(chosen);
      if (candidates.some(r => r[field] !== chosen[field])) result.conflicts.push(field);
    }
  }
  result.field_sources.records = [...records.keys()].map(origin);
  result.errors = qualityErrors(result);
  result.quality = result.errors.length ? 'rejected' : 'approved';
  return result;
}

export async function* lines(file) {
  for await (const line of createInterface({input:createReadStream(file), crlfDelay:Infinity}))
    if (line.trim()) yield line;
}

export async function merge(input = root, output = join(input,'merge')) {
  const groups = new Map();
  const report = {input:0, duplicates:0, conflicts:0, rejectedRows:0, rejectedGroups:0, approved:0, reasons:{}};
  const reject = reasons => {
    for (const reason of reasons) report.reasons[reason] = (report.reasons[reason] ?? 0)+1;
  };
  await mkdir(output,{recursive:true});
  const files = [];
  for (const dir of await readdir(input,{withFileTypes:true})) {
    if (!dir.isDirectory() || resolve(input,dir.name) === resolve(output) || dir.name === 'merge') continue;
    for (const file of await readdir(join(input,dir.name)))
      if (file.endsWith('.ndjson') && !file.endsWith('.raw.ndjson')) files.push(join(input,dir.name,file));
  }
  if (!files.length) throw Error('Inga NDJSON-filer hittades');
  const rejected = createWriteStream(join(output,'rejected.ndjson'));
  const register = createWriteStream(join(output,'register.ndjson'));
  const write = async (out,row) => {
    if (!out.write(JSON.stringify(row)+'\n')) await once(out,'drain');
  };
  for (const file of files.sort()) {
    let n = 0;
    for await (const line of lines(file)) {
      report.input++; n++;
      let row;
      try { row = JSON.parse(line); } catch { row = null; }
      if (row && typeof row === 'object') row.gtin = normalizeGtin(row.gtin);
      const errors = validateFood(row);
      if (!row?.gtin) errors.push('gtin');
      if (!sources.includes(row?.source)) errors.push('unknown_source');
      if (!errors.length) errors.push(...qualityErrors(row,false));
      if (errors.length) {
        report.rejectedRows++; reject(errors);
        await write(rejected,{file,n,quality:'rejected',errors,row});
        continue;
      }
      if (groups.has(row.gtin)) report.duplicates++;
      else groups.set(row.gtin,[]);
      groups.get(row.gtin).push(row);
    }
  }
  for (const group of groups.values()) {
    const row = mergeGroup(group);
    report.conflicts += row.conflicts.length;
    if (row.errors.length) { report.rejectedGroups++; reject(row.errors); }
    else report.approved++;
    await write(register,row);
  }
  await Promise.all([register,rejected].map(out => { out.end(); return once(out,'finish'); }));
  await writeFile(join(output,'report.json'),JSON.stringify(report,null,2)+'\n');
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(await merge(...process.argv.slice(2)));
