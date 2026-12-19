import { describe, expect, it, vi } from 'vitest';
import { BrokerConnectError, requestBrokerCredential } from '../brokerCredential';

const json = (status: number, body: unknown): Response => new Response(JSON.stringify(body), { status });
const issued = { host: 'h', wsPort: '443', wsPath: '/mqtt', username: 'u1', token: 'jwt', expiresAt: 1_000 };
const shared = { host: 'h', wsPort: '443', wsPath: '/mqtt', username: 'shared', password: 'pw' };

function source(fetchFn: typeof fetch, token: string | null = 'access') {
  return { baseUrl: 'https://app.test/', getAccessToken: async () => token, fetchFn };
}

describe('requestBrokerCredential', () => {
  it('posts a room code with the access token and builds the broker url', async () => {
    const fetchFn = vi.fn(async () => json(200, issued));
    const cred = await requestBrokerCredential(source(fetchFn), 'ABC-234');
    expect(cred).toEqual({ url: 'wss://h:443/mqtt', username: 'u1', password: 'jwt', expiresAt: 1_000 });
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://app.test/api/mqtt-token');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer access');
    expect(JSON.parse(init.body as string)).toEqual({ room: 'ABC-234' });
  });

  it('sends a match id as matchId', async () => {
    const fetchFn = vi.fn(async () => json(200, issued));
    const id = '123e4567-e89b-42d3-a456-426614174000';
    await requestBrokerCredential(source(fetchFn), id);
    expect(JSON.parse((fetchFn.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)).toEqual({ matchId: id });
  });

  it('falls back to the legacy endpoint only when the signing key is not configured', async () => {
    const fetchFn = vi.fn(async (url: RequestInfo | URL) =>
      String(url).endsWith('/api/mqtt-token') ? json(503, { error: 'signing_key_not_configured' }) : json(200, shared));
    const cred = await requestBrokerCredential(source(fetchFn), 'ABC-234');
    expect(cred).toEqual({ url: 'wss://h:443/mqtt', username: 'shared', password: 'pw', expiresAt: null });
    expect(String(fetchFn.mock.calls[1][0])).toBe('https://app.test/api/mqtt-config');
  });

  it.each([
    ['another 503', 503, { error: 'lookup_failed' }],
    ['a 500', 500, { error: 'signing_key_invalid' }],
    ['a 401', 401, { error: 'not_authenticated' }],
    ['a 429', 429, { error: 'rate_limited' }],
  ])('does not fall back on %s', async (_n, status, body) => {
    const fetchFn = vi.fn(async () => json(status, body));
    await expect(requestBrokerCredential(source(fetchFn), 'ABC-234')).rejects.toMatchObject({ reason: 'config' });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('fails when the fallback is gone, when offline and when signed out', async () => {
    const gone = vi.fn(async (url: RequestInfo | URL) =>
      String(url).endsWith('/api/mqtt-token') ? json(503, { error: 'signing_key_not_configured' }) : json(404, {}));
    await expect(requestBrokerCredential(source(gone), 'ABC-234')).rejects.toBeInstanceOf(BrokerConnectError);
    await expect(requestBrokerCredential(source(vi.fn().mockRejectedValue(new TypeError('offline'))), 'ABC-234')).rejects.toMatchObject({ reason: 'config' });
    const never = vi.fn();
    await expect(requestBrokerCredential(source(never, null), 'ABC-234')).rejects.toMatchObject({ reason: 'config' });
    expect(never).not.toHaveBeenCalled();
  });

  it('rejects a response without an expiry', async () => {
    const fetchFn = vi.fn(async () => json(200, { ...issued, expiresAt: undefined }));
    await expect(requestBrokerCredential(source(fetchFn), 'ABC-234')).rejects.toBeInstanceOf(BrokerConnectError);
  });
});
