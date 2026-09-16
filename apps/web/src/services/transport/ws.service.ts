// ws.service.ts — EMQX MQTT (over WebSocket) client for online multiplayer.
// Ported from apps/desktop/src/services/transport/ws.service.ts. Protocol and
// message shapes (GameMsg) are unchanged so a web client and a desktop client
// can join the same room/topic and exchange moves.
import mqtt, { type MqttClient } from 'mqtt';
import type { GameMsg } from '@/types/network.types';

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
type StatusHandler = (s: 'connected' | 'disconnected' | 'error') => void;

class WsService {
  private client: MqttClient | null = null;
  private currentTopic: string | null = null;
  private myUserId = '';
  private msgHandlers = new Set<MsgHandler>();
  private statusHandlers = new Set<StatusHandler>();

  async connect(userId: string): Promise<void> {
    this.disconnect();

    // Fetched at runtime instead of read from a NEXT_PUBLIC_ build-time env var,
    // so the broker credential isn't baked into the static JS bundle — see
    // src/app/api/mqtt-config/route.ts for the rationale and its limits.
    const configRes = await fetch('/api/mqtt-config');
    if (!configRes.ok) {
      throw new Error('Failed to load MQTT connection config from /api/mqtt-config');
    }
    const { host, wsPort, wsPath, username, password } = (await configRes.json()) as {
      host: string;
      wsPort: string;
      wsPath: string;
      username: string;
      password: string;
    };

    this.myUserId = userId;
    const url = `wss://${host}:${wsPort}${wsPath}`;

    return new Promise((resolve, reject) => {
      const client = mqtt.connect(url, {
        username,
        password,
        clientId: `tricki-${userId}-${Math.random().toString(16).slice(2)}`,
        clean: true,
        reconnectPeriod: 2000,
      });
      this.client = client;

      const onConnect = (): void => {
        client.off('error', onError);
        resolve();
      };
      const onError = (err: Error): void => {
        client.off('connect', onConnect);
        reject(err);
      };
      client.once('connect', onConnect);
      client.once('error', onError);

      client.on('connect', () => this.statusHandlers.forEach((h) => h('connected')));
      client.on('close', () => this.statusHandlers.forEach((h) => h('disconnected')));
      client.on('error', () => this.statusHandlers.forEach((h) => h('error')));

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
    this.client?.end(true);
    this.client = null;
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
