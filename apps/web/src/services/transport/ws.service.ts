// ws.service.ts — EMQX MQTT (over WebSocket) client for online multiplayer.
// Ported from apps/desktop/src/services/transport/ws.service.ts. Protocol and
// message shapes (GameMsg) are unchanged so a web client and a desktop client
// can join the same room/topic and exchange moves.
import mqtt, { type MqttClient } from 'mqtt';
import type { ConnectionFailure, GameMsg } from '@/types/network.types';

// Topic naming: one MQTT topic per room ("group"), shared by all three apps
// (desktop/web/mobile) so they can play against each other. Keep this prefix
// identical across apps — it is the cross-client compatibility contract.
const TOPIC_PREFIX = 'ultimate-tricki/rooms/';

// ── MQTT envelope ────────────────────────────────────────────────────────────
// MQTT (unlike Azure Web PubSub's group semantics) does not exclude the
// publisher from its own subscription, so every published message carries the
// sender's userId and each client filters out its own echo on receipt.
interface MqttEnvelope {
  fromUserId: string;
  data: GameMsg;
}

type MsgHandler = (msg: GameMsg) => void;
type StatusHandler = (s: 'connected' | 'disconnected') => void;

const CONNECT_TIMEOUT_MS = 10_000;

export class WsConnectError extends Error {
  constructor(readonly reason: Exclude<ConnectionFailure, 'no_host'>, message: string) {
    super(message);
    this.name = 'WsConnectError';
  }
}

interface MqttConfig {
  host: string;
  wsPort: string;
  wsPath: string;
  username: string;
  password: string;
}

async function loadConfig(): Promise<MqttConfig> {
  try {
    const res = await fetch('/api/mqtt-config');
    if (res.ok) return (await res.json()) as MqttConfig;
  } catch {
    // Network failure — reported below like any other missing config.
  }
  throw new WsConnectError('config', 'Failed to load MQTT connection config from /api/mqtt-config');
}

class WsService {
  private client: MqttClient | null = null;
  private currentTopic: string | null = null;
  private myUserId = '';
  private attempt = 0;
  private msgHandlers = new Set<MsgHandler>();
  private statusHandlers = new Set<StatusHandler>();

  /**
   * Resolves on the first successful connection. Rejects with a WsConnectError
   * when the first attempt fails; the client keeps retrying in the background
   * until disconnect(), so callers that give up must call it.
   */
  async connect(userId: string): Promise<void> {
    this.disconnect();
    const attempt = ++this.attempt;

    // Fetched at runtime instead of read from a NEXT_PUBLIC_ build-time env var,
    // so the broker credential isn't baked into the static JS bundle — see
    // src/app/api/mqtt-config/route.ts for the rationale and its limits.
    const { host, wsPort, wsPath, username, password } = await loadConfig();
    if (attempt !== this.attempt) throw new WsConnectError('broker', 'Connection attempt superseded');

    this.myUserId = userId;
    const url = `wss://${host}:${wsPort}${wsPath}`;

    return new Promise((resolve, reject) => {
      const client = mqtt.connect(url, {
        username,
        password,
        clientId: `tricki-${userId}-${Math.random().toString(16).slice(2)}`,
        clean: true,
        reconnectPeriod: 2000,
        connectTimeout: CONNECT_TIMEOUT_MS,
      });
      this.client = client;

      // Browsers report a failed WebSocket only as 'close', without an 'error'.
      // Settling twice is harmless, so later events need no bookkeeping.
      const emit = (status: 'connected' | 'disconnected'): void => {
        if (this.client === client) this.statusHandlers.forEach((h) => h(status));
      };
      client.on('connect', () => { emit('connected'); resolve(); });
      const onLost = (): void => {
        emit('disconnected');
        reject(new WsConnectError('broker', 'Could not connect to the MQTT broker'));
      };
      client.on('close', onLost);
      client.on('error', onLost);

      client.on('message', (_topic, payload) => {
        try {
          const envelope = JSON.parse(payload.toString()) as MqttEnvelope;
          if (envelope.fromUserId === this.myUserId) return; // filter own echo
          this.msgHandlers.forEach((h) => h(envelope.data));
        } catch {
          // malformed message — ignore
        }
      });
    });
  }

  joinGroup(group: string): void {
    const topic = `${TOPIC_PREFIX}${group}`;
    this.currentTopic = topic;
    this.client?.subscribe(topic, { qos: 1 });
  }

  send(msg: GameMsg): void {
    if (!this.currentTopic || !this.client?.connected) return;
    const envelope: MqttEnvelope = { fromUserId: this.myUserId, data: msg };
    this.client.publish(this.currentTopic, JSON.stringify(envelope), { qos: 1 });
  }

  disconnect(): void {
    const client = this.client;
    this.client = null; // first, so the closing client reports no status
    this.attempt++;
    client?.end(true);
    this.currentTopic = null;
  }

  onMessage(h: MsgHandler): () => void {
    this.msgHandlers.add(h);
    return () => this.msgHandlers.delete(h);
  }

  onStatus(h: StatusHandler): () => void {
    this.statusHandlers.add(h);
    return () => this.statusHandlers.delete(h);
  }
}

export const wsService = new WsService();
