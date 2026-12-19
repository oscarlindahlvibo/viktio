import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { convertProduct, normalizeGtin, number, packageAmount, summarize, fetchExport, convertFile, statsFile, NUTRIENTS, USER_AGENT, exportBytes } from './openfoodfacts.mjs';

// Synthetic edge cases, not real product claims. No production mock data.
const fixtures = JSON.parse(await readFile(new URL('./fixtures/openfoodfacts/products.json', import.meta.url), 'utf8'));
const date = '2026-12-19T00:00:00.000Z';
const paths = [];
afterEach(async () => { vi.unstubAllGlobals(); vi.restoreAllMocks(); await Promise.all(paths.splice(0).map(p => rm(p, { recursive: true, force: true }))); });
async function temp() { const path = await mkdtemp(join(tmpdir(), 'viktio-off-test-')); paths.push(path); return path; }
function product(extra) { return { ...fixtures[0], ...extra }; }

// Local viktio-food-v1 validator: format.mjs belongs to v7-c and is not required here.
function validate(row) {
  const keys = ['source', 'external_id', 'gtin', 'name', 'brand', 'quantity', 'net_amount', 'net_unit', 'basis', ...NUTRIENTS, 'ingredients_sv', 'category_hint', 'image_url', 'license', 'source_url', 'fetched_at'];
  expect(Object.keys(row).sort()).toEqual(keys.sort());
  for (const k of ['external_id', 'name', 'source_url']) expect(row[k]).toEqual(expect.any(String));
  for (const k of ['brand', 'quantity', 'ingredients_sv', 'category_hint', 'image_url']) expect(row[k] === null || typeof row[k] === 'string').toBe(true);
  expect(row.source).toBe('openfoodfacts'); expect(row.license).toBe('ODbL-1.0');
  expect(row.gtin === null || /^\d{13,14}$/.test(row.gtin) && normalizeGtin(row.gtin) === row.gtin).toBe(true);
  expect(['100g', '100ml']).toContain(row.basis); expect([null, 'g', 'ml']).toContain(row.net_unit);
  for (const k of [...NUTRIENTS, 'net_amount']) expect(row[k] === null || typeof row[k] === 'number' && Number.isFinite(row[k]) && row[k] >= 0).toBe(true);
  expect(new Date(row.fetched_at).toISOString()).toBe(date);
  expect(new URL(row.source_url).hostname).toBe('world.openfoodfacts.org');
}

describe('OFF conversion', () => {
  it('keeps named products when only another localized or generic name is present', () => {
    const p = product({ product_name_sv: '', product_name: '', product_name_en: '', generic_name_sv: '', product_name_xx: 'Persikohalvor' });
    expect(convertProduct(p, date).row.name).toBe('Persikohalvor');
    expect(convertProduct({ ...p, product_name_sv: 'Svenskt namn' }, date).row.name).toBe('Svenskt namn');
    expect(convertProduct({ ...p, product_name_xx: '', generic_name: 'Generiskt källnamn' }, date).row.name).toBe('Generiskt källnamn');
    expect(convertProduct({ ...p, product_name_xx: '', generic_name_ro: 'Nectar de portocale' }, date).row.name).toBe('Nectar de portocale');
    expect(convertProduct({ ...p, product_name_xx: '', product_name_debug: 'Historisk felsökning' }, date).reason).toBe('missing_name');
  });

  it('prefers Swedish, converts kJ and sodium, and preserves provenance and ml', () => {
    const { row } = convertProduct(fixtures[0], date); validate(row);
    expect(row).toMatchObject({ name: 'Svenskt testnamn', basis: '100ml', net_amount: 1500, net_unit: 'ml', protein_g: 1.2, sugar_g: 0, image_url: null, ingredients_sv: 'Vatten, havre.' });
    expect(row.kcal).toBeCloseTo(100); expect(row.salt_g).toBeCloseTo(0.1);
  });
  it('preserves actual zero values rather than deriving replacements', () => {
    const { row } = convertProduct(fixtures[1], date); validate(row);
    expect(row).toMatchObject({ name: 'Fallback name', kcal: 0, salt_g: 0, net_amount: 500, net_unit: 'g', basis: '100g', gtin: '0036000291452' });
  });
  it('keeps partial nutrition and invalid GTIN as null', () => {
    for (const p of fixtures.slice(2, 4)) validate(convertProduct(p, date).row);
    expect(convertProduct(fixtures[3], date).row).toMatchObject({ gtin: null, kcal: null, protein_g: null, fat_g: null, fiber_g: 1, ingredients_sv: null });
  });
  it('counts precise exclusion reasons and requires exact Sweden tag', () => {
    expect(fixtures.slice(4).map(p => convertProduct(p, date).reason)).toEqual(['missing_name', 'missing_nutrition', 'outside_sweden', 'outside_sweden']);
    expect(convertProduct(product({ code: null, _id: null }), date).reason).toBe('missing_id');
  });
  it('never substitutes prepared/serving nutrition for as-sold 100g', () => {
    expect(convertProduct(product({ nutriments: { 'energy-kcal_serving': 100, 'energy-kcal_prepared_100g': 100 } }), date).reason).toBe('missing_nutrition');
    expect(convertProduct(product({ nutriments: { energy_100g: 418.4, energy_unit: 'kJ' } }), date).row.kcal).toBeCloseTo(100);
    expect(convertProduct(product({ nutriments: { energy_100g: 418.4 } }), date).row.kcal).toBeCloseTo(100);
    expect(convertProduct(product({ nutriments: { energy_100g: 418.4, energy_unit: 'kcal' } }), date).row.kcal).toBeCloseTo(100);
  });
  it('does not label beverage powder sold by weight as 100ml', () => {
    expect(convertProduct(product({ quantity: '250 g' }), date).row.basis).toBe('100g');
    expect(convertProduct(product({ quantity: null, categories_tags: ['en:beverages', 'en:powdered-drinks'] }), date).row.basis).toBe('100g');
    expect(convertProduct(product({ quantity: null }), date).row.basis).toBe('100ml');
  });
  it('parses package units conservatively', () => {
    expect(packageAmount({ quantity: '33 cl' })).toEqual({ net_amount: 330, net_unit: 'ml' });
    expect(packageAmount({ quantity: '9'.repeat(400) + ' kg' })).toEqual({ net_amount: null, net_unit: null });
    expect(packageAmount({ quantity: '1000', product_quantity: 1000 })).toEqual({ net_amount: null, net_unit: null });
    expect(packageAmount({ quantity: '7.788 kg (6 * 1,298 kg)', product_quantity: 7788, product_quantity_unit: 'g' })).toEqual({ net_amount: 7788, net_unit: 'g' });
  });
  it('validates check digits without repairing barcodes', () => {
    for (const code of ['96385074', '036000291452', '3017620422003', '03017620422003']) expect(normalizeGtin(code)).not.toBeNull();
    for (const code of ['3017620422004', '12345', '3017-620422003', 3017620422003, '123456789012345', null]) expect(normalizeGtin(code)).toBeNull();
    expect(normalizeGtin('96385074')).toBe('0000096385074');
  });
  it('rejects invalid numbers, preserves zero and supports decimal commas', () => {
    for (const v of ['', ' ', null, undefined, false, NaN, Infinity, -1, '12g', '<0.1', [], '0x10']) expect(number(v)).toBeNull();
    expect(number('0')).toBe(0); expect(number('1,5')).toBe(1.5);
  });
  it('computes percentages over emitted products and splits brands', () => {
    const rows = fixtures.map(p => convertProduct(p, date).row).filter(Boolean);
    const s = summarize(rows);
    expect(s.products).toBe(4); expect(s.with_gtin).toBe(3); expect(s.complete_nutrition_percent).toBe(50);
    expect(s.top_20_brands).toEqual([{ brand: 'Test A', products: 1 }, { brand: 'Test B', products: 1 }]);
    expect(summarize([]).gtin_percent).toBe(0);
  });
});

describe('streamed file pipeline', () => {
  it('filters a compressed export then converts and recounts the NDJSON', async () => {
    const dir = await temp();
    const data = gzipSync(fixtures.map(p => JSON.stringify(p)).join('\n'));
    const mock = vi.fn(async () => new Response(data, { headers: { 'content-length': String(data.length), etag: 'test-snapshot' } }));
    vi.stubGlobal('fetch', mock);
    const meta = await fetchExport(dir);
    expect(mock.mock.calls[0][1].headers['User-Agent']).toBe(USER_AGENT);
    expect(meta).toMatchObject({ scanned: 8, selected: 6, compressed_bytes: data.length });
    expect(meta.compressed_sha256).toBe(createHash('sha256').update(data).digest('hex'));
    const stats = await convertFile(dir);
    expect(stats).toMatchObject({ products: 4, scanned: 6, rejected: { missing_name: 1, missing_nutrition: 1 } });
    expect(await statsFile(dir)).toMatchObject({ products: 4, complete_nutrition: 2 });
    for (const line of (await readFile(join(dir, 'openfoodfacts.ndjson'), 'utf8')).trim().split('\n')) {
      const row = JSON.parse(line); validate({ ...row, fetched_at: date });
      expect(row.fetched_at).toBe(meta.fetched_at);
    }
    await writeFile(join(dir, 'sweden.raw.ndjson'), '{}\n');
    await expect(convertFile(dir)).rejects.toThrow('Råfilen');
    expect((await statsFile(dir)).products).toBe(4); // Previous complete result survives failure.
  });
  it('rejects duplicate IDs and a changed snapshot count without replacing a complete result', async () => {
    const dir = await temp();
    const raw = [fixtures[0], fixtures[0]].map(p => JSON.stringify(p)).join('\n') + '\n';
    await writeFile(join(dir, 'sweden.raw.ndjson'), raw);
    await writeFile(join(dir, 'fetch.json'), JSON.stringify({ fetched_at: date, selected: 2, raw_sha256: createHash('sha256').update(raw).digest('hex') }));
    await writeFile(join(dir, 'openfoodfacts.ndjson'), 'previous-result\n');
    await expect(convertFile(dir)).rejects.toThrow('Dubblett');
    expect(await readFile(join(dir, 'openfoodfacts.ndjson'), 'utf8')).toBe('previous-result\n');
    const single = JSON.stringify(fixtures[0]) + '\n';
    await writeFile(join(dir, 'sweden.raw.ndjson'), single);
    await writeFile(join(dir, 'fetch.json'), JSON.stringify({ fetched_at: date, selected: 2, raw_sha256: createHash('sha256').update(single).digest('hex') }));
    await expect(convertFile(dir)).rejects.toThrow('Råfilen');
  });
  it('fails closed on HTTP errors and truncated gzip, without API requests', async () => {
    const dir = await temp();
    const mock = vi.fn(async () => new Response('', { status: 503 })); vi.stubGlobal('fetch', mock);
    await expect(fetchExport(dir)).rejects.toThrow('503'); expect(mock).toHaveBeenCalledTimes(1);
    mock.mockImplementation(async () => new Response(gzipSync('abc\n').subarray(0, 12)));
    await expect(fetchExport(dir)).rejects.toThrow();
    await expect(readFile(join(dir, 'fetch.json'))).rejects.toThrow();
  });
});


describe('bounded immutable HTTP ranges', () => {
  it('reassembles ordered bytes even when range responses finish out of order', async () => {
    const source = Buffer.from('abcdefghijklmnopqrstuv');
    const initial = new Response('', { headers: { 'accept-ranges': 'bytes', 'content-length': String(source.length), etag: 'version-1' } });
    Object.defineProperty(initial, 'url', { value: 'https://example.test/export.gz' });
    let active = 0, peak = 0;
    const mock = vi.fn(async (_url, options) => {
      active++; peak = Math.max(peak, active);
      const [, startText, endText] = options.headers.Range.match(/bytes=(\d+)-(\d+)/);
      const start = Number(startText), end = Number(endText);
      expect(options.headers['If-Match']).toBe('version-1');
      await new Promise(resolve => setTimeout(resolve, start === 0 ? 10 : 0));
      active--;
      return new Response(source.subarray(start, end + 1), { status: 206, headers: { etag: 'version-1', 'content-range': `bytes ${start}-${end}/${source.length}` } });
    });
    vi.stubGlobal('fetch', mock);
    const chunks = [];
    for await (const chunk of exportBytes(initial, 4)) chunks.push(chunk);
    expect(Buffer.concat(chunks)).toEqual(source); expect(peak).toBe(4);
    expect(mock).toHaveBeenCalledTimes(6);
  });
  it('stops if server ignores ranges, changes the snapshot or rate limits', async () => {
    for (const status of [200, 206, 429]) {
      const initial = new Response('', { headers: { 'accept-ranges': 'bytes', 'content-length': '4', etag: 'version-1' } });
      const mock = vi.fn(async () => new Response('abcd', { status, headers: { etag: 'changed', 'content-range': 'bytes 0-3/4' } }));
      vi.stubGlobal('fetch', mock);
      await expect((async () => { for await (const _chunk of exportBytes(initial)) { /* drain */ } })()).rejects.toThrow('OFF range');
      expect(mock).toHaveBeenCalledTimes(1);
    }
  });
});


describe('real 2026 nutrition v3 schema', () => {
  it('prefers manufacturer to packaging/USDA and direct references to servings', () => {
    const set = (source, per, value) => ({ source, preparation: 'as_sold', per, per_quantity: per === 'serving' ? 25 : 100, per_unit: 'g', nutrients: { 'energy-kcal': { value, unit: 'kcal' } } });
    const p = product({ nutriments: {}, nutrition: { input_sets: [set('usda', '100g', 1), set('packaging', '100g', 2), set('manufacturer', '100g', 3)] } });
    expect(convertProduct(p, date).row.kcal).toBe(3);
    p.nutrition.input_sets = [set('packaging', 'serving', 100), set('packaging', '100g', 50)];
    expect(convertProduct(p, date).row.kcal).toBe(50);
    p.nutrition.input_sets = [{ ...set('packaging', 'serving', 100), per_unit: undefined }];
    expect(convertProduct(p, date).reason).toBe('missing_nutrition');
  });

  it('converts an actual projected export row with empty legacy nutriments', async () => {
    const fixture = JSON.parse(await readFile(new URL('./fixtures/openfoodfacts/real-v3.json', import.meta.url), 'utf8'));
    const { row } = convertProduct(fixture.product, date); validate(row);
    expect(row).toMatchObject({ external_id: '0013409516645', kcal: 185, protein_g: 0.9, carbohydrate_g: 45, fat_g: 0.1, salt_g: 5, basis: '100g' });
    expect(row.source_url).toBe(fixture.source_url); expect(row.license).toBe(fixture.license);
  });
  it('respects explicit 100ml, units and as-sold state instead of prepared aggregates', async () => {
    const modern = JSON.parse(await readFile(new URL('./fixtures/openfoodfacts/modern.json', import.meta.url), 'utf8'));
    const rows = modern.map(p => convertProduct(p, date));
    expect(rows[0].row).toMatchObject({ kcal: 40, protein_g: 0, carbohydrate_g: 10, fat_g: 0, salt_g: 0.1, basis: '100ml' });
    expect(rows[1].row).toMatchObject({ kcal: 400, protein_g: 8, carbohydrate_g: 20, fat_g: 4, basis: '100g' });
    expect(rows[2].row).toMatchObject({ kcal: 100, fat_g: null, basis: '100g' });
    expect(rows[3].reason).toBe('missing_nutrition'); // No stale v2 or ingredient estimates.
    expect(rows[4].row).toMatchObject({ kcal: 10, salt_g: 0, fiber_g: null, basis: '100ml' });
    expect(rows[5].reason).toBe('missing_nutrition'); // No computed-only or unknown units.
    for (const { row } of rows) if (row) validate(row);
  });
});


describe('resumable network failures', () => {
  it('retries a transient socket failure and reuses completed byte ranges', async () => {
    const cacheDir = await temp();
    const data = Buffer.from('abcdefgh');
    const response = () => {
      const r = new Response('', { headers: { 'accept-ranges': 'bytes', 'content-length': '8', etag: 'version-1' } });
      Object.defineProperty(r, 'url', { value: 'https://example.test/export.gz' }); return r;
    };
    let failed = false;
    const mock = vi.fn(async (_url, options) => {
      const [, a, b] = options.headers.Range.match(/bytes=(\d+)-(\d+)/);
      if (!failed) { failed = true; throw new TypeError('fetch failed', { cause: { code: 'UND_ERR_SOCKET' } }); }
      return new Response(data.subarray(Number(a), Number(b) + 1), { status: 206, headers: { etag: 'version-1', 'content-range': `bytes ${a}-${b}/8` } });
    });
    vi.stubGlobal('fetch', mock); vi.spyOn(console, 'error').mockImplementation(() => {});
    async function consume() { const parts = []; for await (const p of exportBytes(response(), 4, { cacheDir })) parts.push(p); return Buffer.concat(parts); }
    expect(await consume()).toEqual(data); expect(mock).toHaveBeenCalledTimes(3);
    mock.mockClear();
    expect(await consume()).toEqual(data); expect(mock).not.toHaveBeenCalled();
    await writeFile(join(cacheDir, '000000000000.part.gz'), 'truncated');
    expect(await consume()).toEqual(data); expect(mock).toHaveBeenCalledTimes(1);
  });
});
