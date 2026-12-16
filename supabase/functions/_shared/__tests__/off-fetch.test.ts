import { expect, it, vi } from 'vitest';
import { fetchOFF, OFFUnavailableError } from '../off-fetch';
it('distinguishes upstream HTTP failures and timeout from empty results', async () => {
  for (const fetcher of [vi.fn().mockResolvedValue(new Response('', { status: 503 })),
    vi.fn().mockRejectedValue(new DOMException('timeout', 'TimeoutError')),
    vi.fn().mockResolvedValue(new Response('invalid json'))]) {
    await expect(fetchOFF('https://example.test', fetcher)).rejects.toBeInstanceOf(OFFUnavailableError);
  }
  await expect(fetchOFF('https://example.test', vi.fn().mockResolvedValue(Response.json({ hits: [] })))).resolves.toEqual({ hits: [] });
});
