import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class FakeClient extends EventEmitter {
  connected = false;
  subscribe = vi.fn();
  publish = vi.fn();
  end = vi.fn(() => this.emit('close'));
}
const clients: FakeClient[] = [];
vi.mock('mqtt', () => ({ default: { connect: () => { const c = new FakeClient(); clients.push(c); return c; } } }));

const { wsService, WsConnectError } = await import('../ws.service');

const config = { host: 'h', wsPort: '443', wsPath: '/mqtt', username: 'u', password: 'p' };
const fetchMock = vi.fn();
const statuses: string[] = [];
let unsubscribe: () => void;

async function startConnect(): Promise<{ client: FakeClient; result: Promise<void> }> {
  const count = clients.length;
  const result = wsService.connect('me');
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
    await expect(wsService.connect('me')).rejects.toMatchObject({ reason: 'config' });
  });

  it.each(['close', 'error'])('rejects with reason broker when the first attempt ends in %s', async (event) => {
    const { client, result } = await startConnect();
    client.emit(event, new Error('x'));
    await expect(result).rejects.toBeInstanceOf(WsConnectError);
    await expect(result).rejects.toMatchObject({ reason: 'broker' });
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
    const pending = wsService.connect('me');
    wsService.disconnect();
    await expect(pending).rejects.toBeInstanceOf(WsConnectError);
    expect(clients.length).toBe(count);
  });
});
