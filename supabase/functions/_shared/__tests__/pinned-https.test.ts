import { describe, expect, it, vi } from 'vitest';
import { pinnedHttpsRequest, readHttpResponse, type Connection } from '../pinned-https';
function connection(response: string, fragment = 7000) {
  const data = new TextEncoder().encode(response);
  let offset = 0;
  return {
    read: vi.fn(async (buffer: Uint8Array) => {
      if (offset >= data.length) return null;
      const n = Math.min(buffer.length, fragment, data.length - offset);
      buffer.set(data.subarray(offset, offset + n)); offset += n; return n;
    }),
    write: vi.fn(async (buffer: Uint8Array) => buffer.length),
    close: vi.fn(),
  } satisfies Connection;
}
describe('pinned HTTPS transport', () => {
  it('connects to the verified IP and validates TLS against the original hostname', async () => {
    const conn = connection('HTTP/1.1 200 OK\r\nContent-Length: 4\r\n\r\nMat.');
    const connector = { connect: vi.fn(async () => conn), startTls: vi.fn(async () => conn) };
    const response = await pinnedHttpsRequest('https://example.org/recept?q=mat', {}, ['93.184.216.34'], connector);
    expect(await response.text()).toBe('Mat.');
    expect(connector.connect).toHaveBeenCalledWith('93.184.216.34');
    expect(connector.startTls).toHaveBeenCalledWith(conn, 'example.org');
    const request = new TextDecoder().decode(conn.write.mock.calls[0][0]);
    expect(request).toContain('GET /recept?q=mat HTTP/1.1\r\nHost: example.org');
    expect(conn.close).toHaveBeenCalled();
  });
  it('handles fragmented headers, chunk extensions, trailers and unknown lengths', async () => {
    const chunked = connection('HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n3;foo=bar\r\nMat\r\n1\r\n.\r\n0\r\nX-Test: yes\r\n\r\n', 1);
    expect(await (await readHttpResponse(chunked)).text()).toBe('Mat.');
    expect(await (await readHttpResponse(connection('HTTP/1.0 200 OK\r\n\r\nMat.'))).text()).toBe('Mat.');
  });
  it('returns redirects without reading an unbounded body', async () => {
    const result = await readHttpResponse(connection('HTTP/1.1 302 Found\r\nLocation: https://other.example/\r\n\r\n'));
    expect(result.status).toBe(302);
    expect(result.headers.get('location')).toBe('https://other.example/');
  });
  it.each([
    'HTTP/1.1 200 OK\r\nContent-Encoding: gzip\r\n\r\n',
    'HTTP/1.1 200 OK\r\nContent-Length: 2097153\r\n\r\n',
    'HTTP/1.1 200 OK\r\n\r\n' + 'x'.repeat(2097153),
    'HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n200001\r\n',
    'HTTP/1.1 200 OK\r\nContent-Length: 10\r\n\r\nshort',
    'HTTP/1.1 200 OK\r\nContent-Length: 3\r\nContent-Length: 5\r\n\r\n',
    'HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\nContent-Length: 3\r\n\r\n',
    'HTTP/1.1 200 OK\r\nX-Large: ' + 'x'.repeat(16384) + '\r\n\r\n',
  ])('rejects invalid or oversized framing (case %#)', async response => {
    await expect(readHttpResponse(connection(response))).rejects.toThrow();
  });
  it('closes the socket when aborted or TLS fails', async () => {
    const conn = connection('');
    const controller = new AbortController();
    const connector = { connect: async () => conn, startTls: async () => { controller.abort(); throw new Error('TLS failed'); } };
    await expect(pinnedHttpsRequest('https://example.org', { signal: controller.signal }, ['93.184.216.34'], connector)).rejects.toThrow('TLS failed');
    expect(conn.close).toHaveBeenCalled();
  });
});
