// Deno-native TCP pinning keeps DNS resolution separate from TLS hostname verification.
// HTTP/1.1 is intentionally small here: bounded headers/body, no compression or upgrades.
export interface Connection {
  read(buffer: Uint8Array): Promise<number | null>;
  write(buffer: Uint8Array): Promise<number>;
  close(): void;
}
export interface TlsConnector {
  connect(address: string): Promise<Connection>;
  startTls(connection: Connection, hostname: string): Promise<Connection>;
}
const denoConnector: TlsConnector = {
  connect: address => Deno.connect({ hostname: address, port: 443, transport: 'tcp' }),
  startTls: (connection, hostname) => Deno.startTls(connection as Deno.TcpConn, { hostname }),
};

export async function readHttpResponse(connection: Connection, limit = 2 * 1024 * 1024): Promise<Response> {
  let buffer = new Uint8Array(0);
  let wireBytes = 0;
  async function more(): Promise<boolean> {
    const chunk = new Uint8Array(16384);
    const n = await connection.read(chunk);
    if (n == null) return false;
    if (n === 0) throw new Error('Tomt svar från servern.');
    wireBytes += n;
    // Bound chunk framing overhead as well as payload size.
    if (wireBytes > limit + 65536) throw new Error('Sidan är för stor.');
    const next = new Uint8Array(buffer.length + n);
    next.set(buffer); next.set(chunk.subarray(0, n), buffer.length); buffer = next;
    return true;
  }
  let headerBytes = 0;
  async function line(): Promise<string> {
    while (true) {
      let end = -1;
      for (let i = 0; i + 1 < buffer.length; i++) {
        if (buffer[i] === 13 && buffer[i + 1] === 10) { end = i; break; }
      }
      if (end >= 0) {
        headerBytes += end + 2;
        if (headerBytes > 16384) throw new Error('Sidans svarshuvud är för stort.');
        const value = new TextDecoder().decode(buffer.subarray(0, end));
        buffer = buffer.slice(end + 2);
        return value;
      }
      if (buffer.length > 16384 || !await more()) throw new Error('Ogiltigt HTTP-svar.');
    }
  }
  async function bytes(length: number): Promise<Uint8Array> {
    if (!Number.isSafeInteger(length) || length < 0 || length > limit) throw new Error('Sidan är för stor.');
    const result = new Uint8Array(length);
    let offset = 0;
    while (offset < length) {
      if (!buffer.length && !await more()) throw new Error('Hämtningen avbröts.');
      const take = Math.min(buffer.length, length - offset);
      result.set(buffer.subarray(0, take), offset);
      buffer = buffer.slice(take); offset += take;
    }
    return result;
  }
  const statusLine = await line();
  const match = /^HTTP\/1\.[01] ([2-5]\d\d)(?: |$)/.exec(statusLine);
  if (!match) throw new Error('Ogiltigt HTTP-svar.');
  const status = Number(match[1]);
  const headers = new Headers();
  for (let value = await line(); value; value = await line()) {
    const colon = value.indexOf(':');
    if (colon < 1 || /^\s/.test(value)) throw new Error('Ogiltigt HTTP-svar.');
    headers.append(value.slice(0, colon), value.slice(colon + 1).trim());
  }
  if ([204, 205, 304, 301, 302, 303, 307, 308].includes(status)) return new Response(null, { status, headers });
  if (headers.has('content-encoding') && headers.get('content-encoding')?.toLowerCase() !== 'identity') {
    throw new Error('Sidan använder en komprimering som inte stöds.');
  }
  const length = headers.get('content-length');
  const transfer = headers.get('transfer-encoding')?.toLowerCase();
  if ((length && !/^\d+$/.test(length)) || (transfer && (transfer !== 'chunked' || length != null))) {
    throw new Error('Ogiltig HTTP-inramning.');
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  function append(chunk: Uint8Array) {
    size += chunk.length;
    if (size > limit) throw new Error('Sidan är för stor.');
    chunks.push(chunk);
  }
  if (transfer === 'chunked') {
    while (true) {
      const chunkLine = await line();
      const chunkSize = /^([0-9a-f]+)(?:;.*)?$/i.exec(chunkLine);
      if (!chunkSize) throw new Error('Ogiltig HTTP-inramning.');
      const count = parseInt(chunkSize[1], 16);
      if (count === 0) { while (await line()) { /* bounded trailers */ } break; }
      if (count > limit - size) throw new Error('Sidan är för stor.');
      append(await bytes(count));
      const end = await bytes(2);
      if (end[0] !== 13 || end[1] !== 10) throw new Error('Ogiltig HTTP-inramning.');
    }
  } else if (length != null) {
    append(await bytes(Number(length)));
  } else {
    do { append(buffer); buffer = new Uint8Array(0); } while (await more());
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
  return new Response(body, { status, headers });
}

export async function pinnedHttpsRequest(
  input: string, init: RequestInit, addresses: string[], connector: TlsConnector = denoConnector,
): Promise<Response> {
  const url = new URL(input);
  const address = addresses[0];
  if (!address) throw new Error('Adressen saknar godkänd IP-adress.');
  let connection: Connection | undefined;
  const close = () => { try { connection?.close(); } catch { /* Already closed or upgraded. */ } };
  const checkAbort = () => { if (init.signal?.aborted) throw new Error('Hämtningen avbröts.'); };
  init.signal?.addEventListener('abort', close, { once: true });
  try {
    checkAbort();
    connection = await connector.connect(address);
    checkAbort();
    // startTls validates the certificate against the original hostname and sends its SNI.
    connection = await connector.startTls(connection, url.hostname.replace(/^\[|\]$/g, ''));
    checkAbort();
    const message = new TextEncoder().encode(`GET ${url.pathname}${url.search} HTTP/1.1\r\nHost: ${url.host}\r\nUser-Agent: Viktio/1.0\r\nAccept-Encoding: identity\r\nConnection: close\r\n\r\n`);
    let sent = 0;
    while (sent < message.length) {
      const count = await connection.write(message.subarray(sent));
      if (count <= 0) throw new Error('Kunde inte skicka förfrågan.');
      sent += count;
    }
    return await readHttpResponse(connection);
  } finally { close(); init.signal?.removeEventListener('abort', close); }
}
