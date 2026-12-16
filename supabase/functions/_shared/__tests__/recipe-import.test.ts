import { describe, expect, it, vi } from 'vitest';
import { checkedUrl, isPublicAddress, fetchRecipeHtml, extractRecipe, parseServings, recipeInstructions, completeRecipeImport } from '../recipe-import';

const resolve = async () => ['93.184.216.34'];
describe('recipe fetch policy', () => {
  it.each(['http://example.org', 'https://example.org:8080', 'https://user:pass@example.org'])('rejects %s', url => {
    expect(() => checkedUrl(url)).toThrow();
  });
  it.each(['https://koket.se/recept', 'https://www.koket.se/recept', 'https://koket.se./recept'])('pauses Köket: %s', url => {
    expect(() => checkedUrl(url)).toThrow('Import från Köket är pausad.');
  });
  it.each(['127.0.0.1', '10.0.0.1', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1',
    '0.0.0.0', '224.0.0.1', '::1', '::ffff:127.0.0.1', 'fc00::1', 'fdff::1', 'fe80::1'])('rejects %s', ip => {
    expect(isPublicAddress(ip)).toBe(false);
  });
  it.each(['93.184.216.34', '2606:4700:4700::1111'])('allows %s', ip => expect(isPublicAddress(ip)).toBe(true));
  it('rejects DNS answers containing any internal address without fetching', async () => {
    const request = vi.fn();
    await expect(fetchRecipeHtml('https://example.org', async () => ['93.184.216.34', '10.0.0.1'], request)).rejects.toThrow('inte tillåten');
    expect(request).not.toHaveBeenCalled();
  });
  it('checks redirected hosts, including Köket and private addresses', async () => {
    for (const target of ['https://127.0.0.1', 'https://koket.se']) {
      const request = vi.fn(async () => new Response(null, { status: 302, headers: { location: target } }));
      await expect(fetchRecipeHtml('https://example.org', resolve, request)).rejects.toThrow();
      expect(request).toHaveBeenCalledTimes(1);
    }
  });
  it('allows three redirects and rejects the fourth', async () => {
    const request = vi.fn(async () => new Response(null, { status: 302, headers: { location: '/next' } }));
    await expect(fetchRecipeHtml('https://example.org', resolve, request)).rejects.toThrow('omdirigeringar');
    expect(request).toHaveBeenCalledTimes(4);
    const success = vi.fn().mockImplementationOnce(async () => new Response(null, { status: 302, headers: { location: '/a' } }))
      .mockImplementationOnce(async () => new Response(null, { status: 302, headers: { location: '/b' } }))
      .mockImplementationOnce(async () => new Response(null, { status: 302, headers: { location: '/c' } }))
      .mockImplementationOnce(async () => new Response('recipe'));
    await expect(fetchRecipeHtml('https://example.org', resolve, success)).resolves.toBe('recipe');
  });
  it('limits both declared and streamed body size', async () => {
    for (const response of [new Response('x', { headers: { 'content-length': '2097153' } }), new Response('x'.repeat(2097153))]) {
      await expect(fetchRecipeHtml('https://example.org', resolve, vi.fn(async () => response))).rejects.toThrow('stor');
    }
  });
  it('times out DNS as well as requests after ten seconds', async () => {
    vi.useFakeTimers();
    try {
      const pending = expect(fetchRecipeHtml('https://example.org', () => new Promise(() => {}))).rejects.toThrow('för lång tid');
      await vi.advanceTimersByTimeAsync(10000);
      await pending;
    } finally { vi.useRealTimers(); }
  });
});
describe('JSON-LD', () => {
  it.each([
    "<script nonce='a' type='application/ld+json'>",
    '<script TYPE="application/ld+json" defer>',
    '<script defer type=application/ld+json>',
  ])('handles attributes: %s', tag => {
    expect(extractRecipe(`${tag}{"@graph":[[{"@type":["Thing","Recipe"],"name":"Soppa"}]]}</script>`)?.name).toBe('Soppa');
  });
  it('skips malformed blocks and recursively finds recipes', () => {
    expect(extractRecipe('<script type="application/ld+json">broken</script><script type="application/ld+json">[{"@type":"Recipe","name":"Mat"}]</script>')?.name).toBe('Mat');
  });
  it('flattens sections, steps and string arrays', () => {
    expect(recipeInstructions([{ '@type': 'HowToSection', itemListElement: [{ text: 'Hacka.' }, 'Koka.'] }, 'Servera.'])).toBe('Hacka.\nKoka.\nServera.');
  });
  it.each([['4 portioner', 4], ['12 bullar', 12], [0, 4], [null, 4], ['okänt', 4], [['6 portioner'], 6]])('servings %s', (value, expected) => {
    expect(parseServings(value)).toBe(expected);
  });
});
describe('partial import cleanup', () => {
  it.each(['ingredient insert', 'match RPC', 'recalculate RPC'])('removes recipe after %s fails', async message => {
    const remove = vi.fn(async () => {});
    await expect(completeRecipeImport(async () => { throw new Error(message); }, remove)).rejects.toThrow(message);
    expect(remove).toHaveBeenCalledOnce();
  });
  it('reports failed cleanup', async () => {
    await expect(completeRecipeImport(async () => { throw new Error('insert'); }, async () => { throw new Error('delete'); })).rejects.toThrow('kunde inte tas bort');
  });
  it('keeps a successfully saved recipe', async () => {
    const remove = vi.fn(async () => {});
    await expect(completeRecipeImport(async () => 'id', remove)).resolves.toBe('id');
    expect(remove).not.toHaveBeenCalled();
  });
});
