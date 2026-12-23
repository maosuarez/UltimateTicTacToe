import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BrokerConnectError, type BrokerCredential } from '../brokerCredential';
import { BrokerTransport, HANDOVER_MS, RENEW_BEFORE_MS, TOPIC_PREFIX, type BrokerClient } from '../brokerTransport';

class FakeClient implements BrokerClient {
  connected = false;
  ended = false;
  published: Array<{ topic: string; payload: string }> = [];
  subscribed: string[] = [];
  refuse = false;
  private l: Record<string, Array<(...a: string[]) => void>> = {};
  constructor(readonly credential: BrokerCredential) {}
  private on(ev: string, cb: (...a: string[]) => void): void { (this.l[ev] ??= []).push(cb); }
  onConnect(cb: () => void): void { this.on('connect', cb); }
  onClose(cb: () => void): void { this.on('close', cb); }
  onError(cb: () => void): void { this.on('error', cb); }
  onMessage(cb: (p: string) => void): void { this.on('message', cb); }
  async subscribe(topic: string): Promise<void> {
    if (this.refuse) throw new Error('refused');
    this.subscribed.push(topic);
  }
  publish(topic: string, payload: string): void { this.published.push({ topic, payload }); }
  forced: boolean | undefined;
  end(force?: boolean): void { this.forced = force; this.ended = true; this.connected = false; this.fire('close'); }
  fire(ev: string, ...a: string[]): void { (this.l[ev] ?? []).slice().forEach((cb) => cb(...a)); }
  open(): void { this.connected = true; this.fire('connect'); }
  deliver(from: string, data: unknown): void { this.fire('message', JSON.stringify({ fromUserId: from, data })); }
}

type Msg = { type: string; n?: number };
let clients: FakeClient[];
let now: number;
let transport: BrokerTransport<Msg>;
let getCredential: ReturnType<typeof vi.fn>;
let autoOpen: boolean;

const flush = (): Promise<void> => vi.advanceTimersByTimeAsync(0);
const topic = (g: string): string => `${TOPIC_PREFIX}${g}`;

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  clients = [];
  now = 1_000_000;
  autoOpen = true;
  let issued = 0;
  getCredential = vi.fn(async (group: string) => ({ url: `wss://b/${group}`, username: 'me', password: `t${++issued}`, expiresAt: now + 15 * 60_000 }));
  transport = new BrokerTransport<Msg>({
    getCredential,
    now: () => now,
    openClient: (credential) => {
      const c = new FakeClient(credential);
      clients.push(c);
      if (autoOpen) queueMicrotask(() => c.open());
      return c;
    },
  });
});
afterEach(() => {
  transport.disconnect();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('BrokerTransport connect', () => {
  it('subscribes to the group on the credential it was issued', async () => {
    await transport.connect('me', 'ABC-234');
    expect(getCredential).toHaveBeenCalledWith('ABC-234');
    expect(clients[0].subscribed).toEqual([topic('ABC-234')]);
  });

  it('rejects when the broker refuses the subscription', async () => {
    autoOpen = false;
    const result = transport.connect('me', 'ABC-234');
    result.catch(() => {});
    await flush();
    clients[0].refuse = true;
    clients[0].open();
    await expect(result).rejects.toBeInstanceOf(BrokerConnectError);
  });

  it('opens no client when superseded while fetching the credential', async () => {
    const pending = transport.connect('me', 'ABC-234');
    transport.disconnect();
    await expect(pending).rejects.toBeInstanceOf(BrokerConnectError);
    expect(clients).toHaveLength(0);
  });

  it('ignores its own echo and delivers messages from others', async () => {
    await transport.connect('me', 'ABC-234');
    const got: Msg[] = [];
    transport.onMessage((m) => got.push(m));
    clients[0].deliver('me', { type: 'x' });
    clients[0].deliver('peer', { type: 'y' });
    expect(got).toEqual([{ type: 'y' }]);
  });
});

describe('credential renewal', () => {
  it('opens and subscribes a second connection before closing the first, on the same topic', async () => {
    await transport.connect('me', 'ABC-234');
    await vi.advanceTimersByTimeAsync(13 * 60_000 - 1);
    expect(clients).toHaveLength(1);
    now += 13 * 60_000;
    await vi.advanceTimersByTimeAsync(1);
    expect(clients).toHaveLength(2);
    expect(clients[1].subscribed).toEqual([topic('ABC-234')]);
    expect(clients[1].credential.password).toBe('t2');
    expect(clients[0].ended).toBe(true);
    expect(RENEW_BEFORE_MS).toBe(2 * 60_000);
  });

  it('keeps the old connection and sends through it while the new one is not ready', async () => {
    await transport.connect('me', 'ABC-234');
    autoOpen = false;
    now += 13 * 60_000;
    await vi.advanceTimersByTimeAsync(13 * 60_000);
    expect(clients).toHaveLength(2);
    transport.send({ type: 'move', n: 4 });
    expect(clients[0].published).toHaveLength(1);
    expect(clients[0].ended).toBe(false);
    clients[1].open();
    await flush();
    expect(clients[0].ended).toBe(true);
    transport.send({ type: 'move', n: 5 });
    expect(clients[1].published.map((p) => JSON.parse(p.payload).data.n)).toEqual([5]);
  });

  it('keeps receiving from both connections while they overlap', async () => {
    await transport.connect('me', 'ABC-234');
    const got: Msg[] = [];
    transport.onMessage((m) => got.push(m));
    autoOpen = false;
    await vi.advanceTimersByTimeAsync(13 * 60_000);
    clients[0].deliver('peer', { type: 'a' });
    clients[1].open();
    clients[1].deliver('peer', { type: 'b' });
    await flush();
    expect(got.map((m) => m.type)).toEqual(['a', 'b']);
  });

  it('retries when the credential request fails and keeps the old connection', async () => {
    await transport.connect('me', 'ABC-234');
    getCredential.mockRejectedValueOnce(new BrokerConnectError('config', 'x'));
    await vi.advanceTimersByTimeAsync(13 * 60_000);
    expect(clients).toHaveLength(1);
    expect(clients[0].ended).toBe(false);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(clients).toHaveLength(2);
  });

  it('fetches a new credential when the connection drops after the old one expired', async () => {
    await transport.connect('me', 'ABC-234');
    now += 16 * 60_000;
    clients[0].fire('close');
    await flush();
    expect(clients).toHaveLength(2);
    expect(clients[1].credential.password).toBe('t2');
  });

  it('does not renew the legacy shared login', async () => {
    getCredential.mockResolvedValue({ url: 'wss://b', username: 'shared', password: 'pw', expiresAt: null });
    await transport.connect('me', 'ABC-234');
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    expect(clients).toHaveLength(1);
  });
});

describe('moving from room to match', () => {
  it('connects with a match credential before closing the room connection', async () => {
    await transport.connect('me', 'ABC-234');
    transport.joinGroup('match-1');
    await flush();
    expect(getCredential).toHaveBeenLastCalledWith('match-1');
    expect(clients[1].subscribed).toEqual([topic('match-1')]);
    expect(clients[0].ended).toBe(false);
  });

  it('delivers a message sent during the change on the old topic, then on both until the handover ends', async () => {
    await transport.connect('me', 'ABC-234');
    autoOpen = false;
    transport.joinGroup('match-1');
    await flush();
    transport.send({ type: 'move', n: 1 });
    expect(clients[0].published.map((p) => p.topic)).toEqual([topic('ABC-234')]);

    clients[1].open();
    await flush();
    transport.send({ type: 'move', n: 2 });
    expect(clients[1].published.map((p) => p.topic)).toEqual([topic('match-1')]);
    expect(clients[0].published.map((p) => p.topic)).toEqual([topic('ABC-234'), topic('ABC-234')]);

    await vi.advanceTimersByTimeAsync(HANDOVER_MS);
    expect(clients[0].ended).toBe(true);
    transport.send({ type: 'move', n: 3 });
    expect(clients[0].published).toHaveLength(2);
    expect(clients[1].published).toHaveLength(2);
  });

  it('is not renewed back to the room while the change is under way', async () => {
    await transport.connect('me', 'ABC-234');
    transport.joinGroup('match-1');
    await vi.advanceTimersByTimeAsync(13 * 60_000);
    expect(getCredential.mock.calls.map((c) => c[0]).slice(-1)).toEqual(['match-1']);
  });

  it('ignores a request for the group it already uses', async () => {
    await transport.connect('me', 'ABC-234');
    transport.joinGroup('ABC-234');
    await flush();
    expect(clients).toHaveLength(1);
  });
});

describe('status', () => {
  it('reports only the active connection, and error as configured', async () => {
    const seen: string[] = [];
    transport.onStatus((s) => seen.push(s));
    await transport.connect('me', 'ABC-234');
    transport.joinGroup('match-1');
    await flush();
    clients[0].fire('close'); // the retired one
    expect(seen).toEqual(['connected']);
    clients[1].fire('error');
    expect(seen).toEqual(['connected', 'disconnected']);
  });

  it('closes at once, or after sending what is pending when asked to', async () => {
    await transport.connect('me', 'ABC-123');
    transport.disconnect();
    expect(clients[0].forced).toBe(true);
    await transport.connect('me', 'ABC-123');
    transport.send({ type: 'bye' });
    transport.disconnect(true);
    expect(clients[1].forced).toBe(false);
  });
});
