import { pinnedHttpsRequest } from './pinned-https.ts';

// Runtime-independent parsing and bounded network policy; dependencies are injected for tests.
export class ImportError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export function checkedUrl(input: string): URL {
  let url: URL;
  try { url = new URL(input); } catch { throw new ImportError('Ogiltig URL'); }
  url.hostname = url.hostname.replace(/\.$/, '');
  if (url.hostname === 'koket.se' || url.hostname.endsWith('.koket.se')) {
    throw new ImportError('Import från Köket är pausad.', 403);
  }
  if (url.protocol !== 'https:' || (url.port && url.port !== '443') || url.username || url.password) {
    throw new ImportError('Endast HTTPS på port 443 är tillåtet.');
  }
  return url;
}
export function isPublicAddress(address: string): boolean {
  const ip = address.toLowerCase().replace(/^\[|\]$/g, '');
  if (ip.includes(':')) {
    // Only global unicast. This also rejects mapped IPv4, ULA, loopback and link-local.
    if (!/^[23][0-9a-f]{0,3}:/.test(ip) || !/^[0-9a-f:]+$/.test(ip)) return false;
    return !/^(2001:(?:0:|db8:|[12][0-9a-f]?:)|2002:)/.test(ip);
  }
  const parts = ip.split('.');
  if (parts.length !== 4 || parts.some(p => !/^\d{1,3}$/.test(p) || Number(p) > 255)) return false;
  const [a, b, c] = parts.map(Number);
  return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0 || (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113));
}
export type Resolver = (hostname: string) => Promise<string[]>;
export async function fetchRecipeHtml(input: string, resolve: Resolver, request: (input: string, init: RequestInit, addresses: string[]) => Promise<Response> = pinnedHttpsRequest): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  const aborted = new Promise<never>((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(new ImportError('Hämtningen tog för lång tid.', 504)), { once: true });
  });
  async function run() {
    let url = checkedUrl(input);
    for (let redirects = 0; ; redirects++) {
      const hostname = url.hostname.replace(/^\[|\]$/g, '');
      const addresses = /^[\d.]+$/.test(hostname) || hostname.includes(':') ? [hostname] : await resolve(hostname);
      if (!addresses.length || addresses.some(a => !isPublicAddress(a))) throw new ImportError('Adressen är inte tillåten.');
      const response = await request(url.href, { redirect: 'manual', signal: controller.signal, headers: { 'User-Agent': 'Viktio/1.0' } }, addresses);
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        await response.body?.cancel();
        const location = response.headers.get('location');
        if (redirects >= 3 || !location) throw new ImportError('För många eller ogiltiga omdirigeringar.');
        url = checkedUrl(new URL(location, url).href);
        continue;
      }
      if (!response.ok) { await response.body?.cancel(); throw new ImportError('Kunde inte hämta sidan', 502); }
      const limit = 2 * 1024 * 1024;
      if (Number(response.headers.get('content-length')) > limit) {
        await response.body?.cancel(); throw new ImportError('Sidan är för stor.', 413);
      }
      const reader = response.body?.getReader();
      if (!reader) return '';
      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > limit) throw new ImportError('Sidan är för stor.', 413);
          chunks.push(value);
        }
      } finally { await reader.cancel(); reader.releaseLock(); }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      return new TextDecoder().decode(bytes);
    }
  }
  try { return await Promise.race([run(), aborted]); }
  finally { clearTimeout(timer); controller.abort(); }
}

type JsonObject = Record<string, unknown>;
export function extractRecipe(html: string): JsonObject | null {
  function find(value: unknown): JsonObject | null {
    if (Array.isArray(value)) {
      for (const item of value) { const result = find(item); if (result) return result; }
    } else if (value && typeof value === 'object') {
      const obj = value as JsonObject;
      const types = Array.isArray(obj['@type']) ? obj['@type'] : [obj['@type']];
      if (types.some(t => typeof t === 'string' && /(?:^|[/#])Recipe$/.test(t))) return obj;
      return find(obj['@graph']);
    }
    return null;
  }
  for (const match of html.matchAll(/<script\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (!/(?:^|\s)type\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json'|application\/ld\+json(?=\s|$))/i.test(match[1])) continue;
    try { const result = find(JSON.parse(match[2])); if (result) return result; } catch { /* Try the next block. */ }
  }
  return null;
}
export function parseServings(value: unknown): number {
  if (Array.isArray(value)) { for (const v of value) { const n = parseServingsValue(v); if (n) return n; } return 4; }
  return parseServingsValue(value) ?? 4;
}
function parseServingsValue(value: unknown): number | null {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value.match(/\d+/)?.[0]) : NaN;
  return Number.isSafeInteger(n) && n > 0 && n <= 2147483647 ? n : null;
}
export function recipeInstructions(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(recipeInstructions).filter(Boolean).join('\n');
  if (value && typeof value === 'object') {
    const obj = value as JsonObject;
    return recipeInstructions(obj.itemListElement ?? obj.text);
  }
  return '';
}

// Compensates all partial recipe writes, including matching/RPC failures.
export async function completeRecipeImport<T>(write: () => Promise<T>, remove: () => Promise<void>): Promise<T> {
  try { return await write(); }
  catch (error) {
    try { await remove(); } catch { throw new ImportError('Importen misslyckades och receptet kunde inte tas bort. Kontakta support.', 500); }
    throw error;
  }
}
