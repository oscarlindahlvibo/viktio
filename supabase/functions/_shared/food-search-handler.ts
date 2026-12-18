import { fetchOFF, OFFUnavailableError } from './off-fetch.ts';
import { mapOFFProduct } from './off-product.ts';
import { corsHeaders, json, readParams } from './http.ts';

const SEARCH_FIELDS = 'code,product_name,brands,image_url,image_front_small_url,quantity,nutriments,serving_size,serving_quantity,serving_quantity_unit,last_modified_t';

export function searchWords(query: string): string[] {
  return [...new Set(query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2))];
}

function wordHits(p: Record<string, unknown>, words: string[]): number {
  const brands = Array.isArray(p.brands) ? p.brands.join(' ') : String(p.brands ?? '');
  const hay = `${p.product_name ?? ''} ${brands}`.toLowerCase();
  return words.filter((w) => hay.includes(w)).length;
}

export function createFoodSearchHandler(
  localSearch: (query: string, authorization: string | null) => Promise<Record<string, unknown>[]>,
  fetcher: typeof fetch = fetch,
) {
  async function searchByBarcode(barcode: string) {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=product_name,brands,image_url,image_front_small_url,quantity,nutriments,serving_size,serving_quantity,serving_quantity_unit,last_modified_t`;
    const data = await fetchOFF(url, fetcher);
    if (data.status !== 1 || !data.product) {
      return json({ results: [] });
    }

    const p = data.product;
    const result = mapOFFProduct(p, barcode);

    return json({ results: result ? [result] : [] });
  }


  // Open Food Facts' search service (search-a-licious); the legacy cgi/search.pl endpoint is unreliable.
  async function searchOFF(q: string, pageSize: number): Promise<Record<string, unknown>[]> {
    const params = new URLSearchParams({ q, page_size: String(pageSize), fields: SEARCH_FIELDS });
    const data = await fetchOFF(`https://search.openfoodfacts.org/search?${params}`, fetcher);
    return data.hits || [];
  }

  async function searchByName(query: string, authorization: string | null) {
    if (query.length < 2) {
      return json({ results: [] });
    }

    const local = await localSearch(query, authorization);
    if (local?.length >= 30) return json({ results: local });

    // Prefer products sold in Sweden; top up with global results when there are few.
    // When Open Food Facts is unavailable, local hits are still returned; the error
    // status is only used when there is nothing at all to show.
    let products: Record<string, unknown>[];
    try {
      products = await searchOFF(`${query} countries:"en:sweden"`, 30).catch(() => []);
      if (products.length < 10) {
        const seen = new Set(products.map((p) => p.code));
        const global = await searchOFF(query, 30);
        products = products.concat(global.filter((p) => !seen.has(p.code)));
      }
    } catch (err) {
      if (local?.length) return json({ results: local, partial: true });
      throw err;
    }

    // OFF matches every word within one field, so "arla fil jordgubb" (brand plus name) finds nothing.
    // With few hits, also ask for any of the words and keep products that match nearly all of them.
    const words = searchWords(query);
    if (products.length < 10 && words.length >= 2) {
      try {
        const seen = new Set(products.map((p) => p.code));
        const loose = await searchOFF(words.map((w) => `"${w}"`).join(' OR '), 60);
        const needed = words.length >= 3 ? words.length - 1 : words.length;
        const ranked = loose
          .filter((p) => !seen.has(p.code))
          .map((p) => ({ p, hits: wordHits(p, words) }))
          .filter(({ hits }) => hits >= needed)
          .sort((a, b) => b.hits - a.hits)
          .map(({ p }) => p);
        products = products.concat(ranked);
      } catch { /* keep what we have */ }
    }

    const results = products
      .filter((p) => p.product_name)
      .slice(0, 30)
      .map((p) => mapOFFProduct(p, String(p.code || '')))
      .filter(Boolean);

    const barcodes = new Set((local || []).map((p: { barcode: string | null }) => p.barcode).filter(Boolean));
    return json({ results: [...(local || []), ...results.filter(p => p && !barcodes.has(p.barcode))].slice(0, 30) });
  }

  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

    const params = await readParams(req);
    const query = params.q || '';
    const barcode = params.barcode || '';

    try {
      if (barcode) {
        return await searchByBarcode(barcode);
      }
      if (query) {
        return await searchByName(query, req.headers.get('Authorization'));
      }
      return json({ results: [] });
    } catch (err) {
      return json({ error: err instanceof Error ? err.message : 'Okänt fel' }, { status: err instanceof OFFUnavailableError ? 502 : 500 });
    }
  };
}
