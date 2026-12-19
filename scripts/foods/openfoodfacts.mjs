#!/usr/bin/env node
/** Offline OFF export. Never connects to Viktio/Supabase. Node >= 22. */
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { createGunzip } from 'node:zlib';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createInterface } from 'node:readline';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const EXPORT_URL = 'https://static.openfoodfacts.org/data/openfoodfacts-products.jsonl.gz';
export const USER_AGENT = 'Viktio/1.0 (+https://viktio.vibogruppen.se)';
export const DEFAULT_DIR = '/tmp/viktio-foods/openfoodfacts';
export const NUTRIENTS = ['kcal', 'protein_g', 'carbohydrate_g', 'sugar_g', 'fat_g', 'saturated_fat_g', 'fiber_g', 'salt_g'];
const text = value => typeof value === 'string' && value.trim() ? value.trim() : null;
export function number(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !/^\d+(?:[.,]\d+)?$/.test(value.trim())) return null;
  const n = Number(typeof value === 'string' ? value.trim().replace(',', '.') : value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** GTIN-8/UPC-A are zero-padded to GTIN-13; never invent a check digit. */
export function normalizeGtin(value) {
  if (typeof value !== 'string') return null;
  const code = value.trim();
  if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(code)) return null;
  let sum = 0;
  for (let i = code.length - 2, weight = 3; i >= 0; i--, weight = 4 - weight) sum += Number(code[i]) * weight;
  if ((10 - sum % 10) % 10 !== Number(code.at(-1))) return null;
  return code.padStart(13, '0');
}

export function packageAmount(p) {
  const quantity = text(p.quantity);
  // Includes multipacks; never interpret an unqualified OFF product_quantity as grams.
  const match = quantity?.match(/^\s*(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*(kg|g|mg|ml|cl|dl|l)\s*$/i);
  if (match) {
    const unit = match[3].toLowerCase();
    const amount = Number(match[2].replace(',', '.')) * Number(match[1] ?? 1);
    const factor = { kg: 1000, g: 1, mg: 0.001, ml: 1, cl: 10, dl: 100, l: 1000 }[unit];
    if (Number.isFinite(amount * factor) && amount * factor > 0) return { net_amount: amount * factor, net_unit: ['kg', 'g', 'mg'].includes(unit) ? 'g' : 'ml' };
  }
  const n = number(p.product_quantity);
  const unit = text(p.product_quantity_unit)?.toLowerCase();
  if (n > 0 && ['g', 'ml'].includes(unit)) return { net_amount: n, net_unit: unit };
  return { net_amount: null, net_unit: null };
}

const NUTRIENT_IDS = ['energy-kcal', 'energy-kj', 'energy', 'proteins', 'carbohydrates', 'sugars', 'fat', 'saturated-fat', 'fiber', 'salt', 'sodium'];
const SOURCE_PRIORITY = { manufacturer: 0, packaging: 1, usda: 2 };
const PER_PRIORITY = { '100g': 0, '100ml': 1, '1l': 2, '1kg': 3, serving: 4 };

function reference(set) {
  const direct = { '100g': [100, 'g'], '100ml': [100, 'ml'], '1kg': [1000, 'g'], '1l': [1000, 'ml'] }[set.per];
  const quantity = direct?.[0] ?? number(set.per_quantity);
  const unit = direct?.[1] ?? text(set.per_unit)?.toLowerCase();
  if (!(quantity > 0) || !['g', 'ml', 'kg', 'l'].includes(unit)) return null;
  const amount = quantity * (['kg', 'l'].includes(unit) ? 1000 : 1);
  if (!Number.isFinite(amount)) return null;
  return { basis: ['ml', 'l'].includes(unit) ? '100ml' : '100g', factor: 100 / amount };
}

/** v3 input sets retain as-sold/serving/unit provenance lost by old v2 fields.
 * Do not import ingredient estimates as if they were declared label values.
 */
export function readNutrition(p) {
  const modern = p.nutrition;
  if (!modern || (!Array.isArray(modern.input_sets) && !modern.aggregated_set)) return { n: p.nutriments ?? {}, basis: null };
  const inputs = (Array.isArray(modern.input_sets) ? modern.input_sets : [])
    .filter(set => set?.preparation === 'as_sold' && Object.hasOwn(SOURCE_PRIORITY, set.source))
    .sort((a, b) => SOURCE_PRIORITY[a.source] - SOURCE_PRIORITY[b.source] || (PER_PRIORITY[a.per] ?? 9) - (PER_PRIORITY[b.per] ?? 9));
  // Read-only aggregate is only a fallback, and can itself describe prepared food.
  const aggregate = modern.aggregated_set;
  if (aggregate?.preparation === 'as_sold') inputs.push({ ...aggregate, aggregated: true });
  const n = {};
  let basis = null;
  for (const set of inputs) {
    const ref = reference(set);
    if (!ref || basis && basis !== ref.basis) continue;
    for (const id of NUTRIENT_IDS) {
      const nutrient = set.nutrients?.[id];
      if (!nutrient || set.aggregated && !Object.hasOwn(SOURCE_PRIORITY, nutrient.source)) continue;
      if (['<', '>', '≤', '≥'].includes(nutrient.modifier)) continue;
      const value = number(nutrient.value); // value_computed is not a label declaration.
      if (value === null) continue;
      const unit = text(nutrient.unit)?.toLowerCase();
      let key = id, unitFactor;
      if (id.startsWith('energy')) {
        if (!['kj', 'kcal'].includes(unit)) continue;
        key = unit === 'kj' ? 'energy-kj' : 'energy-kcal';
        unitFactor = 1;
      } else {
        unitFactor = { g: 1, mg: 0.001, 'µg': 0.000001, 'μg': 0.000001, ug: 0.000001, kg: 1000 }[unit];
        if (unitFactor === undefined) continue;
      }
      const normalized = value * unitFactor * ref.factor;
      if (!Number.isFinite(normalized)) continue;
      const field = `${key}_100g`;
      if (n[field] === undefined) { n[field] = normalized; basis = ref.basis; }
    }
  }
  return { n, basis };
}

function localizedName(p, kind) {
  // OFF uses ISO language suffixes and xx for names without a known language.
  return Object.keys(p).filter(k => k.startsWith(`${kind}_`) && /^[a-z]{2}$/.test(k.slice(kind.length + 1)))
    .sort().map(k => text(p[k])).find(Boolean) ?? null;
}

export function convertProduct(p, fetchedAt) {
  if (!Array.isArray(p?.countries_tags) || !p.countries_tags.includes('en:sweden')) return { reason: 'outside_sweden' };
  const name = text(p.product_name_sv) ?? text(p.product_name) ?? text(p.product_name_en) ?? text(p.generic_name_sv)
    ?? localizedName(p, 'product_name') ?? text(p.generic_name) ?? text(p.generic_name_en) ?? localizedName(p, 'generic_name');
  if (!name) return { reason: 'missing_name' };
  const externalId = text(p.code) ?? text(p._id);
  if (!externalId) return { reason: 'missing_id' };
  const { n, basis: declaredBasis } = readNutrition(p);
  const energyKj = number(n['energy-kj_100g']) ?? number(n.energy_100g);
  const kcal = number(n['energy-kcal_100g']) ?? (energyKj === null ? null : energyKj / 4.184);
  const sodium = number(n.sodium_100g);
  const nutrients = {
    kcal, protein_g: number(n.proteins_100g), carbohydrate_g: number(n.carbohydrates_100g),
    sugar_g: number(n.sugars_100g), fat_g: number(n.fat_100g), saturated_fat_g: number(n['saturated-fat_100g']),
    fiber_g: number(n.fiber_100g), salt_g: number(n.salt_100g) ?? (sodium === null ? null : sodium * 2.5),
  };
  if (Object.values(nutrients).every(v => v === null)) return { reason: 'missing_nutrition' };
  const amount = packageAmount(p);
  const tags = Array.isArray(p.categories_tags) ? p.categories_tags : [];
  // OFF uses *_100g keys for both 100g and 100ml. No density conversion is made.
  // A beverage tag alone is insufficient: powders/syrups may be sold by weight.
  const liquid = amount.net_unit === 'ml' || (amount.net_unit === null && (
    /\b(?:ml|cl|dl|l)\s*$/i.test(text(p.serving_size) ?? '') ||
    tags.includes('en:beverages') && !tags.some(t => /powder|dehydrated|dried/.test(t))
  ));
  return { row: {
    source: 'openfoodfacts', external_id: externalId, gtin: normalizeGtin(externalId), name,
    brand: text(p.brands), quantity: text(p.quantity), ...amount, basis: declaredBasis ?? (liquid ? '100ml' : '100g'),
    ...nutrients, ingredients_sv: text(p.ingredients_text_sv),
    category_hint: text(p.categories) ?? (tags.length ? tags.join(', ') : null),
    // Images require separate CC BY-SA attribution not represented in viktio-food-v1.
    image_url: null, license: 'ODbL-1.0',
    source_url: `https://world.openfoodfacts.org/product/${encodeURIComponent(externalId)}`,
    fetched_at: fetchedAt,
  } };
}

async function jsonFile(path, value) {
  await writeFile(`${path}.part`, `${JSON.stringify(value, null, 2)}\n`);
  await rename(`${path}.part`, path);
}

/** Bounded, resumable ranges from one ETag; HTTP errors are never retried. */
export async function* exportBytes(response, chunkSize = 16 * 1024 * 1024, { cacheDir = null, concurrency = 4, metrics = null } = {}) {
  const size = Number(response.headers.get('content-length'));
  const etag = response.headers.get('etag');
  if (response.headers.get('accept-ranges') !== 'bytes' || !etag || !(size > 0)) {
    yield* Readable.fromWeb(response.body);
    return;
  }
  if (cacheDir) await mkdir(cacheDir, { recursive: true });
  await response.body.cancel();
  const controller = new AbortController();
  const pending = [];
  let offset = 0;
  function enqueue() {
    if (offset >= size || controller.signal.aborted) return;
    const start = offset, end = Math.min(size - 1, start + chunkSize - 1);
    offset = end + 1;
    const request = (async () => {
      const cachePath = cacheDir && join(cacheDir, `${String(start).padStart(12, '0')}.part.gz`);
      if (cachePath) {
        try {
          const bytes = await readFile(cachePath);
          if (bytes.length === end - start + 1) { if (metrics) metrics.reused_ranges++; return bytes; }
        } catch (error) { if (error.code !== 'ENOENT') throw error; }
      }
      for (let attempt = 0; ; attempt++) {
        try {
          const part = await fetch(response.url, {
            headers: { 'User-Agent': USER_AGENT, Range: `bytes=${start}-${end}`, 'If-Match': etag },
            signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10 * 60 * 1000)]),
          });
          if (part.status !== 206 || part.headers.get('content-range') !== `bytes ${start}-${end}/${size}` || part.headers.get('etag') !== etag) {
            if (part.body) await part.body.cancel().catch(() => {});
            throw new Error(`OFF range: HTTP ${part.status} eller ändrad export. Försök senare; ingen automatisk omgång vid rate limit.`);
          }
          const bytes = Buffer.from(await part.arrayBuffer());
          if (bytes.length !== end - start + 1) throw new Error('Ofullständig range');
          if (cachePath) {
            await writeFile(`${cachePath}.tmp`, bytes);
            await rename(`${cachePath}.tmp`, cachePath);
          }
          if (metrics) metrics.downloaded_ranges++;
          return bytes;
        } catch (error) {
          const transient = ['UND_ERR_SOCKET', 'UND_ERR_CONNECT_TIMEOUT', 'ECONNRESET', 'ETIMEDOUT', 'EAI_AGAIN'].includes(error.cause?.code ?? error.code) || error.name === 'TimeoutError';
          if (!transient || controller.signal.aborted || attempt >= 2) { controller.abort(error); throw error; }
          if (metrics) metrics.transient_retries++;
          console.error(`Tillfälligt nätfel för byte ${start}; nytt försök ${attempt + 1}/2`);
          await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
        }
      }
    })();
    request.catch(() => {});
    pending.push(request);
  }
  try {
    for (let i = 0; i < concurrency; i++) enqueue();
    while (pending.length) {
      const bytes = await pending.shift();
      // Refill only when downstream is ready; compressed buffers are bounded.
      yield bytes;
      enqueue();
    }
  } finally { controller.abort(); }
}

/** Downloads all compressed bytes, but retains only exact Sweden matches on disk. */
export async function fetchExport(dir = DEFAULT_DIR) {
  await mkdir(dir, { recursive: true });
  const started = new Date().toISOString();
  const response = await fetch(EXPORT_URL, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(6 * 60 * 60 * 1000) });
  if (!response.ok || !response.body) throw new Error(`OFF export: HTTP ${response.status}. Ingen API-massökning görs; försök exporten senare.`);
  const destination = join(dir, 'sweden.raw.ndjson');
  const chunkSize = 16 * 1024 * 1024;
  const cacheKey = createHash('sha256').update(`${response.url}|${response.headers.get('etag')}|${response.headers.get('content-length')}|${chunkSize}`).digest('hex').slice(0, 24);
  const cacheDir = join(dir, 'export-parts', cacheKey);
  await mkdir(cacheDir, { recursive: true });
  await jsonFile(join(cacheDir, 'manifest.json'), { export_url: EXPORT_URL, etag: response.headers.get('etag'), compressed_bytes: response.headers.get('content-length'), chunk_size: chunkSize, license: 'ODbL-1.0' });
  const rangeTransfer = { reused_ranges: 0, downloaded_ranges: 0, transient_retries: 0 };
  const hash = createHash('sha256');
  const rawHash = createHash('sha256');
  let bytes = 0, scanned = 0, selected = 0, lastProgress = Date.now();
  const meter = new Transform({ transform(chunk, _encoding, callback) {
    hash.update(chunk); bytes += chunk.length;
    if (Date.now() - lastProgress > 30000) {
      console.error(`Hämtat ${(bytes / 1e9).toFixed(2)} GB; ${scanned} rader, ${selected} Sverigeprodukter`);
      lastProgress = Date.now();
    }
    callback(null, chunk);
  } });
  // pipeline owns upstream errors, including gzip checksum and truncated downloads.
  const gunzip = createGunzip();
  const lines = createInterface({ input: gunzip, crlfDelay: Infinity });
  const inputDone = pipeline(Readable.from(exportBytes(response, chunkSize, { cacheDir, concurrency: 8, metrics: rangeTransfer }), { objectMode: false, highWaterMark: 64 * 1024 }), meter, gunzip);
  inputDone.catch(() => {});
  async function* selectedLines() {
    for await (const line of lines) {
      if (!line.trim()) continue;
      scanned++;
      if (!line.includes('en:sweden')) continue;
      const p = JSON.parse(line);
      if (Array.isArray(p.countries_tags) && p.countries_tags.includes('en:sweden')) {
        selected++;
        const output = `${line}\n`;
        rawHash.update(output);
        yield output;
      }
    }
    await inputDone;
    if (Number(response.headers.get('content-length')) > 0 && bytes !== Number(response.headers.get('content-length'))) throw new Error('Ofullständig export');
    if (!selected) throw new Error('Exporten saknar Sverigeprodukter');
  }
  try {
    await pipeline(selectedLines(), createWriteStream(`${destination}.part`));
    await rename(`${destination}.part`, destination);
    const metadata = {
      source: 'openfoodfacts', license: 'ODbL-1.0', content_license: 'DbCL-1.0',
      export_url: EXPORT_URL, resolved_url: response.url,
      etag: response.headers.get('etag'), last_modified: response.headers.get('last-modified'),
      fetched_at: started, completed_at: new Date().toISOString(), compressed_bytes: bytes,
      range_transfer: rangeTransfer, compressed_sha256: hash.digest('hex'), raw_sha256: rawHash.digest('hex'), scanned, selected,
    };
    await jsonFile(join(dir, 'fetch.json'), metadata);
    return metadata;
  } catch (error) {
    gunzip.destroy();
    await response.body.cancel().catch(() => {});
    await rm(`${destination}.part`, { force: true });
    throw error;
  }
}

export function summarize(rows) {
  const brands = new Map();
  const s = { products: 0, with_gtin: 0, complete_nutrition: 0, with_swedish_ingredients: 0, basis_100ml: 0, without_brand: 0 };
  for (const row of rows) addStats(s, brands, row);
  return finishStats(s, brands);
}
function addStats(s, brands, row) {
  s.products++;
  if (row.gtin !== null) s.with_gtin++;
  if (['kcal', 'protein_g', 'carbohydrate_g', 'fat_g'].every(k => typeof row[k] === 'number' && Number.isFinite(row[k]))) s.complete_nutrition++;
  if (row.ingredients_sv) s.with_swedish_ingredients++;
  if (row.basis === '100ml') s.basis_100ml++;
  if (!row.brand) s.without_brand++;
  // One count per brand per product; multi-brand fields are comma-separated in OFF.
  for (const brand of new Set((row.brand ?? '').split(',').map(b => b.trim()).filter(Boolean))) brands.set(brand, (brands.get(brand) ?? 0) + 1);
}
function finishStats(s, brands) {
  return { ...s, gtin_percent: s.products ? 100 * s.with_gtin / s.products : 0,
    complete_nutrition_percent: s.products ? 100 * s.complete_nutrition / s.products : 0,
    top_20_brands: [...brands].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'sv')).slice(0, 20).map(([brand, products]) => ({ brand, products })) };
}

export async function convertFile(dir = DEFAULT_DIR) {
  const metadata = JSON.parse(await readFile(join(dir, 'fetch.json'), 'utf8'));
  if (!Number.isFinite(Date.parse(metadata.fetched_at))) throw new Error('Ogiltig hämtningstid');
  const rejected = {}, ids = new Set(), brands = new Map(), rawHash = createHash('sha256');
  let scanned = 0, swedishNames = 0;
  const s = { products: 0, with_gtin: 0, complete_nutrition: 0, with_swedish_ingredients: 0, basis_100ml: 0, without_brand: 0 };
  const destination = join(dir, 'openfoodfacts.ndjson');
  async function* records() {
    const input = createReadStream(join(dir, 'sweden.raw.ndjson'));
    const meter = new Transform({ transform(chunk, _encoding, callback) { rawHash.update(chunk); callback(null, chunk); } });
    const streamDone = pipeline(input, meter);
    streamDone.catch(() => {});
    for await (const line of createInterface({ input: meter, crlfDelay: Infinity })) {
      if (!line.trim()) continue;
      scanned++;
      const p = JSON.parse(line);
      const { row, reason } = convertProduct(p, metadata.fetched_at);
      if (!row) { rejected[reason] = (rejected[reason] ?? 0) + 1; continue; }
      if (ids.has(row.external_id)) throw new Error(`Dubblett i exporten: ${row.external_id}`);
      ids.add(row.external_id);
      if (text(p.product_name_sv)) swedishNames++;
      addStats(s, brands, row);
      yield `${JSON.stringify(row)}\n`;
    }
    await streamDone;
    if (scanned !== metadata.selected || rawHash.digest('hex') !== metadata.raw_sha256) throw new Error('Råfilen stämmer inte med fetch.json; kör fetch igen');
  }
  try {
    await pipeline(records(), createWriteStream(`${destination}.part`));
    await rename(`${destination}.part`, destination);
    const stats = { ...finishStats(s, brands), swedish_names: swedishNames, scanned, rejected, fetched_at: metadata.fetched_at, export_last_modified: metadata.last_modified };
    await jsonFile(join(dir, 'conversion.json'), stats);
    return stats;
  } catch (error) {
    await rm(`${destination}.part`, { force: true });
    throw error;
  }
}

export async function statsFile(dir = DEFAULT_DIR) {
  const brands = new Map();
  const s = { products: 0, with_gtin: 0, complete_nutrition: 0, with_swedish_ingredients: 0, basis_100ml: 0, without_brand: 0 };
  for await (const line of createInterface({ input: createReadStream(join(dir, 'openfoodfacts.ndjson')), crlfDelay: Infinity })) {
    if (line.trim()) addStats(s, brands, JSON.parse(line));
  }
  return finishStats(s, brands);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [command, dir = DEFAULT_DIR, ...extra] = process.argv.slice(2);
  const action = { fetch: fetchExport, convert: convertFile, stats: statsFile }[command];
  if (!action || extra.length) { console.error('Användning: node scripts/foods/openfoodfacts.mjs fetch|convert|stats [datakatalog]'); process.exitCode = 1; }
  else action(resolve(dir)).then(result => console.log(JSON.stringify(result, null, 2))).catch(error => { console.error(error); process.exitCode = 1; });
}
