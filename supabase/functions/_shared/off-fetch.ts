/** Keep upstream errors distinct from a successful search with no hits. */
export class OFFUnavailableError extends Error {
  constructor() { super('Kunde inte söka i Open Food Facts. Försök igen senare.'); }
}
export async function fetchOFF(url: string, fetcher: typeof fetch = fetch): Promise<any> {
  try {
    const response = await fetcher(url, {
      headers: { 'User-Agent': 'Viktio/1.0 (https://viktio.vibogruppen.se)' },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new OFFUnavailableError();
    return await response.json();
  } catch { throw new OFFUnavailableError(); }
}
