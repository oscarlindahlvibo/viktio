import { pathToFileURL } from 'node:url';
import { once } from 'node:events';
import { nutrients, normalizeGtin, validateFood } from './format.mjs';
import { lines, qualityErrors, root, sources } from './merge.mjs';

export function batchSql(rows) {
  const values = JSON.stringify(rows).replaceAll("'", "''");
  const columns = [...nutrients, 'sodium_mg','per_amount','unit'];
  return `WITH incoming AS (
  SELECT x.*, s.id AS source_id FROM jsonb_to_recordset('${values}'::jsonb) AS x(
    source text, external_id text, gtin text, name text, brand text, quantity text,
    net_amount numeric, net_unit text, basis text, ingredients_sv text, category_hint text,
    image_url text, license text, source_url text, fetched_at timestamptz, field_sources jsonb,
    ${nutrients.map(k=>k+' numeric').join(', ')})
  JOIN public.food_sources s ON s.slug = CASE x.source WHEN 'openfoodfacts' THEN 'open_food_facts' ELSE x.source END
), saved AS (
  INSERT INTO public.foods AS f (barcode,source_id,external_id,name,brand,package_size,net_amount,net_unit,
    nutrient_basis,ingredients_sv,category_hint,image_url,license,source_url,source_fetched_at,field_sources,quality,status)
  SELECT gtin,source_id,external_id,name,brand,quantity,net_amount,net_unit,basis,ingredients_sv,
    category_hint,image_url,license,source_url,fetched_at,field_sources,'approved','imported' FROM incoming
  ON CONFLICT (barcode) WHERE barcode IS NOT NULL DO UPDATE SET
    ${['source_id','external_id','name','brand','package_size','net_amount','net_unit','nutrient_basis',
      'ingredients_sv','category_hint','image_url','license','source_url','source_fetched_at','field_sources']
      .map(k=>k+'=excluded.'+k).join(', ')}
  WHERE f.created_by IS NULL AND f.status='imported' AND f.quality='approved'
    AND f.canonical_food_id IS NULL
  RETURNING id,barcode
), nutrition AS (
  SELECT saved.id AS food_id, ${nutrients.join(', ')}, salt_g*400 AS sodium_mg,
    100 AS per_amount, substr(basis,4) AS unit
  FROM saved JOIN incoming ON gtin=barcode
), changed AS (
  UPDATE public.food_nutrition n SET ${columns.map(k=>k+'=v.'+k).join(', ')}
  FROM nutrition v WHERE n.food_id=v.food_id RETURNING n.food_id
)
INSERT INTO public.food_nutrition(food_id,${columns.join(', ')})
SELECT * FROM nutrition v WHERE NOT EXISTS (SELECT FROM changed c WHERE c.food_id=v.food_id);\n`;
}

export async function* sql(file) {
  let batch = [];
  yield 'SET standard_conforming_strings = on;\n';
  for await (const line of lines(file)) {
    const row = JSON.parse(line);
    if (row.quality !== 'approved') continue;
    if (validateFood(row).length || !row.gtin || normalizeGtin(row.gtin) !== row.gtin ||
        !sources.includes(row.source) || qualityErrors(row).length || !row.field_sources?.records?.length)
      throw Error('Ogiltig godkänd registerrad: '+row.gtin);
    batch.push(row);
    if (batch.length === 1000) { yield batchSql(batch); batch = []; }
  }
  if (batch.length) yield batchSql(batch);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  for await (const chunk of sql(process.argv[2] ?? root+'/merge/register.ndjson'))
    if (!process.stdout.write(chunk)) await once(process.stdout,'drain');
