// viktio-food-v1 — alla fält krävs, även när värdet är null.
/**
 * @typedef {{
 * source:string, external_id:string, gtin:string|null, name:string,
 * brand:string|null, quantity:string|null, net_amount:number|null, net_unit:'g'|'ml'|null,
 * basis:'100g'|'100ml', kcal:number|null, protein_g:number|null, carbohydrate_g:number|null,
 * sugar_g:number|null, fat_g:number|null, saturated_fat_g:number|null, fiber_g:number|null,
 * salt_g:number|null, ingredients_sv:string|null, category_hint:string|null,
 * image_url:string|null, license:string, source_url:string, fetched_at:string
 * }} ViktioFoodV1
 */
export const nutrients = ['kcal','protein_g','carbohydrate_g','sugar_g','fat_g','saturated_fat_g','fiber_g','salt_g'];

export function normalizeGtin(value) {
  if (typeof value !== 'string') return null;
  const code = value.trim().replace(/[ -]/g, '');
  if (!/^(?:\d{8}|\d{12,14})$/.test(code) || /^0+$/.test(code)) return null;
  const sum = [...code].reverse().reduce((s,d,i) => s + Number(d) * (i % 2 ? 3 : 1), 0);
  return sum % 10 ? null : code.padStart(13, '0').replace(/^0(?=\d{13}$)/, '');
}

const nonempty = v => typeof v === 'string' && v.trim() && !v.includes('\0');
const web = v => nonempty(v) && /^https?:\/\//i.test(v) && URL.canParse(v);

// Return invalid field names. A missing GTIN is valid input but cannot enter the register.
export function validateFood(row) {
  if (!row || typeof row !== 'object') return ['row'];
  const errors = [];
  for (const k of ['source','external_id','name','license','fetched_at'])
    if (!nonempty(row[k])) errors.push(k);
  for (const k of ['brand','quantity','ingredients_sv','category_hint'])
    if (row[k] !== null && !nonempty(row[k])) errors.push(k);
  for (const k of [...nutrients,'net_amount'])
    if (row[k] !== null && (!Number.isFinite(row[k]) || row[k] < 0)) errors.push(k);
  if (!['100g','100ml'].includes(row.basis)) errors.push('basis');
  if (![null,'g','ml'].includes(row.net_unit)) errors.push('net_unit');
  if (row.gtin !== null && (!/^\d{13,14}$/.test(row.gtin) || !normalizeGtin(row.gtin))) errors.push('gtin');
  if (!web(row.source_url)) errors.push('source_url');
  if (row.image_url !== null && !web(row.image_url)) errors.push('image_url');
  const time = row.fetched_at;
  if (typeof time !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(time)
      || !Number.isFinite(Date.parse(time))
      || new Date(time.slice(0,10)).toISOString().slice(0,10) !== time.slice(0,10)) errors.push('fetched_at');
  return [...new Set(errors)];
}
