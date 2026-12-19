import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class FakeClient extends EventEmitter {
  connected = false;
  subscribe = vi.fn((_topic: string, _opts: unknown, cb: (err: Error | null, granted: Array<{ qos: number }>) => void) => cb(null, [{ qos: 1 }]));
  publish = vi.fn();
  end = vi.fn(() => this.emit('close'));
}
const clients: FakeClient[] = [];
vi.mock('mqtt', () => ({ default: { connect: () => { const c = new FakeClient(); clients.push(c); return c; } } }));

vi.mock('@/services/supabase.service', () => ({
  supabaseService: { auth: { getCurrentSession: async () => ({ accessToken: 'access' }) } },
}));

const { wsService, WsConnectError } = await import('../ws.service');

const config = { host: 'h', wsPort: '443', wsPath: '/mqtt', username: 'u', token: 'jwt', expiresAt: Date.now() + 900_000 };
const fetchMock = vi.fn();
const statuses: string[] = [];
let unsubscribe: () => void;

async function startConnect(): Promise<{ client: FakeClient; result: Promise<void> }> {
  const count = clients.length;
  const result = wsService.connect('me', 'ABC-234');
  result.catch(() => {});
  await vi.waitFor(() => expect(clients.length).toBe(count + 1));
  return { client: clients[count], result };
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockResolvedValue({ ok: true, json: async () => config });
  statuses.length = 0;
  unsubscribe = wsService.onStatus((s) => statuses.push(s));
});
afterEach(() => {
  unsubscribe();
  wsService.disconnect();
  vi.unstubAllGlobals();
});

describe('wsService.connect', () => {
  it.each([
    ['a 500', () => fetchMock.mockResolvedValue({ ok: false })],
    ['a network error', () => fetchMock.mockRejectedValue(new TypeError('offline'))],
  ])('rejects with reason config on %s', async (_name, arrange) => {
    arrange();
    await expect(wsService.connect('me', 'ABC-234')).rejects.toMatchObject({ reason: 'config' });
  });

  it.each(['close', 'error'])('rejects with reason broker when the first attempt ends in %s', async (event) => {
    const { client, result } = await startConnect();
    client.emit(event, new Error('x'));
    await expect(result).rejects.toBeInstanceOf(WsConnectError);
    await expect(result).rejects.toMatchObject({ reason: 'broker' });
  });

  it('asks for a credential for the room and subscribes to its topic', async () => {
    const { client, result } = await startConnect();
    client.emit('connect');
    await result;
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/mqtt-token');
    expect(JSON.parse(init.body as string)).toEqual({ room: 'ABC-234' });
    expect(client.subscribe).toHaveBeenCalledWith('ultimate-tricki/rooms/ABC-234', { qos: 1 }, expect.any(Function));
  });

  it('reports drops and recoveries after connecting', async () => {
    const { client, result } = await startConnect();
    client.emit('connect');
    await result;
    client.emit('close');
    client.emit('connect');
    expect(statuses).toEqual(['connected', 'disconnected', 'connected']);
  });

  it('reports nothing from a client that was closed on purpose', async () => {
    const { client, result } = await startConnect();
    client.emit('connect');
    await result;
    wsService.disconnect();
    expect(client.end).toHaveBeenCalled();
    expect(statuses).toEqual(['connected']);
  });

  it('opens no client when it is superseded while loading the config', async () => {
    const count = clients.length;
    const pending = wsService.connect('me', 'ABC-234');
    wsService.disconnect();
    await expect(pending).rejects.toBeInstanceOf(WsConnectError);
    expect(clients.length).toBe(count);
  });
});
