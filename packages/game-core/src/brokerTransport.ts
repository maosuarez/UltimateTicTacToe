// MQTT relay shared by web, desktop and mobile. One room or match is one topic.
// The broker credential is scoped to that topic and short-lived, so the
// transport renews it before expiry and moves from room to match by opening a
// SECOND connection, subscribing, and only then closing the first.
import { BrokerConnectError, type BrokerCredential } from './brokerCredential';

/** Same prefix in all three apps: it is the cross-client compatibility contract. */
export const TOPIC_PREFIX = 'ultimate-tricki/rooms/';

/** Renew this long before the credential expires. */
export const RENEW_BEFORE_MS = 2 * 60_000;
/** After a room-to-match move the old connection stays open this long, so a peer that is still moving does not miss messages. */
export const HANDOVER_MS = 8_000;
const RETRY_MS = 5_000;
const MAX_MOVE_ATTEMPTS = 5;

export interface BrokerClient {
  readonly connected: boolean;
  onConnect(cb: () => void): void;
  onClose(cb: () => void): void;
  onError(cb: () => void): void;
  onMessage(cb: (payload: string) => void): void;
  /** Resolves when the broker grants the subscription; rejects when it refuses. */
  subscribe(topic: string): Promise<void>;
  publish(topic: string, payload: string): void;
  /** Closes after pending publishes are flushed; `force` drops them. */
  end(force?: boolean): void;
}

/** The part of an mqtt.js client this transport uses. */
export interface MqttLike {
  readonly connected: boolean;
  on(event: 'connect' | 'close' | 'error', cb: () => void): unknown;
  on(event: 'message', cb: (topic: string, payload: { toString(): string }) => void): unknown;
  subscribe(topic: string, opts: { qos: 1 }, cb: (err: Error | null, granted?: Array<{ qos: number }>) => void): unknown;
  publish(topic: string, payload: string, opts: { qos: 1 }): unknown;
  end(force?: boolean): unknown;
}

export function adaptMqttClient(c: MqttLike): BrokerClient {
  return {
    get connected() { return c.connected; },
    onConnect: (cb) => { c.on('connect', cb); },
    onClose: (cb) => { c.on('close', cb); },
    onError: (cb) => { c.on('error', cb); },
    onMessage: (cb) => { c.on('message', (_topic, payload) => cb(payload.toString())); },
    subscribe: (topic) => new Promise<void>((resolve, reject) => {
      c.subscribe(topic, { qos: 1 }, (err, granted) => {
        // 128 is MQTT's "subscription refused" return code.
        if (err || !granted || granted.some((g) => g.qos === 128)) reject(err ?? new Error('Subscription refused'));
        else resolve();
      });
    }),
    publish: (topic, payload) => { c.publish(topic, payload, { qos: 1 }); },
    end: (force) => { c.end(force); },
  };
}

export type TransportStatus = 'connected' | 'disconnected' | 'error';

export interface BrokerTransportDeps {
  openClient: (credential: BrokerCredential, clientId: string) => BrokerClient;
  getCredential: (group: string) => Promise<BrokerCredential>;
  /** What a client-side 'error' event is reported as. Web has no separate error status. */
  errorStatus?: Extract<TransportStatus, 'disconnected' | 'error'>;
  now?: () => number;
}

// MQTT (unlike Azure Web PubSub's group semantics) does not exclude the
// publisher from its own subscription, so every message carries the sender's
// id and each client filters out its own echo.
interface Envelope<M> {
  fromUserId: string;
  data: M;
}

interface Live {
  client: BrokerClient;
  group: string;
  topic: string;
  credential: BrokerCredential;
}

export class BrokerTransport<M> {
  private active: Live | null = null;
  /** The previous connection during a room-to-match handover; receives a copy of what is sent. */
  private handover: Live | null = null;
  private handoverTimer: ReturnType<typeof setTimeout> | null = null;
  private renewTimer: ReturnType<typeof setTimeout> | null = null;
  private targetGroup: string | null = null;
  private myUserId = '';
  private attempt = 0;
  private switchSeq = 0;
  private msgHandlers = new Set<(msg: M) => void>();
  private statusHandlers = new Set<(s: TransportStatus) => void>();

  constructor(private readonly deps: BrokerTransportDeps) {}

  private now(): number {
    return (this.deps.now ?? Date.now)();
  }

  /**
   * Resolves once connected and subscribed to `group`. Rejects with a
   * BrokerConnectError when the first attempt fails; the client keeps retrying
   * in the background until disconnect(), so callers that give up must call it.
   */
  async connect(userId: string, group: string): Promise<void> {
    this.disconnect();
    const attempt = ++this.attempt;
    this.myUserId = userId;
    this.targetGroup = group;

    const credential = await this.deps.getCredential(group);
    if (attempt !== this.attempt) throw new BrokerConnectError('broker', 'Connection attempt superseded');

    const live = this.open(credential, group);
    this.active = live; // set first so status events of this client are reported
    await this.ready(live);
    if (attempt === this.attempt) this.scheduleRenewal();
  }

  /** Moves to another room or match, without a gap in what is received. */
  joinGroup(group: string): void {
    if (!this.active || this.targetGroup === group) return;
    this.targetGroup = group;
    void this.switchWithRetry(group, MAX_MOVE_ATTEMPTS);
  }

  send(msg: M): void {
    const live = this.active;
    if (!live || !live.client.connected) return;
    const payload = JSON.stringify({ fromUserId: this.myUserId, data: msg } satisfies Envelope<M>);
    live.client.publish(live.topic, payload);
    if (this.handover?.client.connected) this.handover.client.publish(this.handover.topic, payload);
  }

  /** `flush` lets what was just sent reach the broker before closing. */
  disconnect(flush = false): void {
    const closing = [this.active, this.handover];
    this.active = null; // first, so the closing clients report no status
    this.handover = null;
    this.targetGroup = null;
    this.attempt++;
    this.switchSeq++;
    if (this.renewTimer) clearTimeout(this.renewTimer);
    if (this.handoverTimer) clearTimeout(this.handoverTimer);
    this.renewTimer = this.handoverTimer = null;
    for (const live of closing) live?.client.end(!flush);
  }

  onMessage(h: (msg: M) => void): () => void {
    this.msgHandlers.add(h);
    return () => this.msgHandlers.delete(h);
  }

  onStatus(h: (s: TransportStatus) => void): () => void {
    this.statusHandlers.add(h);
    return () => this.statusHandlers.delete(h);
  }

  private emit(live: Live, status: TransportStatus): void {
    if (this.active === live) this.statusHandlers.forEach((h) => h(status));
  }

  private open(credential: BrokerCredential, group: string): Live {
    const clientId = `tricki-${this.myUserId}-${Math.random().toString(16).slice(2)}`;
    const client = this.deps.openClient(credential, clientId);
    const live: Live = { client, group, topic: `${TOPIC_PREFIX}${group}`, credential };
    client.onConnect(() => this.emit(live, 'connected'));
    client.onClose(() => {
      this.emit(live, 'disconnected');
      // The broker drops an expired credential; reconnecting needs a fresh one.
      const { expiresAt } = credential;
      if (this.active === live && expiresAt !== null && this.now() >= expiresAt - 5_000) void this.switchWithRetry(this.targetGroup ?? group, Infinity);
    });
    client.onError(() => this.emit(live, this.deps.errorStatus ?? 'disconnected'));
    client.onMessage((payload) => this.receive(payload));
    return live;
  }

  /**
   * Resolves once connected and subscribed; rejects if the connection ends
   * first. The client keeps retrying after a rejection and still subscribes
   * when it connects, for callers that leave it running.
   */
  private ready(live: Live): Promise<void> {
    return new Promise((resolve, reject) => {
      let settled = false;
      let subscribed = false;
      const fail = (): void => {
        if (settled) return;
        settled = true;
        reject(new BrokerConnectError('broker', 'Could not connect to the MQTT broker'));
      };
      live.client.onConnect(() => {
        if (subscribed) return;
        live.client.subscribe(live.topic).then(() => {
          subscribed = true;
          if (!settled) { settled = true; resolve(); }
        }, fail);
      });
      live.client.onClose(fail);
      live.client.onError(fail);
    });
  }

  private receive(payload: string): void {
    try {
      const envelope = JSON.parse(payload) as Envelope<M>;
      if (envelope.fromUserId === this.myUserId) return; // own echo
      this.msgHandlers.forEach((h) => h(envelope.data));
    } catch {
      // malformed message — ignore
    }
  }

  private scheduleRenewal(): void {
    if (this.renewTimer) clearTimeout(this.renewTimer);
    this.renewTimer = null;
    const expiresAt = this.active?.credential.expiresAt;
    if (expiresAt === null || expiresAt === undefined) return;
    const delay = Math.max(0, expiresAt - RENEW_BEFORE_MS - this.now());
    this.renewTimer = setTimeout(() => {
      this.renewTimer = null;
      void this.switchWithRetry(this.targetGroup ?? this.active?.group ?? '', Infinity, true);
    }, delay);
  }

  private async switchWithRetry(group: string, attempts: number, renewal = false): Promise<void> {
    for (let i = 0; i < attempts; i++) {
      if (!this.active || (!renewal && this.targetGroup !== group)) return;
      try {
        await this.switchTo(group);
        return;
      } catch (err) {
        console.warn('[broker] switching connection failed, retrying:', err);
        await new Promise((r) => setTimeout(r, RETRY_MS));
      }
    }
  }

  /** Opens a second connection for `group`, subscribes, then retires the first. */
  private async switchTo(group: string): Promise<void> {
    const seq = ++this.switchSeq;
    const credential = await this.deps.getCredential(group);
    if (seq !== this.switchSeq || !this.active) return;
    const next = this.open(credential, group);
    try {
      await this.ready(next);
    } catch (err) {
      next.client.end(true);
      throw err;
    }
    const previous = this.active;
    if (seq !== this.switchSeq || !previous) {
      next.client.end(true);
      return;
    }
    this.active = next;
    this.scheduleRenewal();
    if (previous.group === group) {
      previous.client.end();
      return;
    }
    // Different topic: a peer may still be listening only on the old one.
    this.handover?.client.end();
    if (this.handoverTimer) clearTimeout(this.handoverTimer);
    this.handover = previous;
    this.handoverTimer = setTimeout(() => {
      this.handover = null;
      this.handoverTimer = null;
      previous.client.end();
    }, HANDOVER_MS);
  }
}
