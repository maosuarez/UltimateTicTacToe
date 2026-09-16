// ws.service.ts — Azure Web PubSub client for online multiplayer. Ported from
// apps/web/src/services/transport/ws.service.ts. Protocol, message shapes
// (GameMsg), and the client-access-token JWT it signs are unchanged so a
// mobile client can join the same room/group as a web or desktop client
// (mobile-native spec: "Multiplayer and Cloud Sync Parity" — no mobile-
// specific message format).
//
// One implementation difference from the web version: React Native/Hermes has
// no Web Crypto (`crypto.subtle`) to HMAC-sign the token. `@noble/hashes` is a
// dependency-free, pure-JS HMAC-SHA256 implementation, so the signature bytes
// it produces are identical to what crypto.subtle.sign('HMAC', ...) computes
// for the same key/input — this is a runtime substitution, not a protocol
// change. RN's global `WebSocket` and `TextEncoder` (Hermes, RN 0.72+) are
// used as-is, same as the browser.
import { hmac } from '@noble/hashes/hmac';
import { sha256 } from '@noble/hashes/sha256';
import type { GameMsg } from '../../types/network.types';

const HUB = 'tricki';

function parseConnectionString(cs: string): { endpoint: string; accessKey: string } {
  const parts: Record<string, string> = {};
  for (const segment of cs.split(';')) {
    const eq = segment.indexOf('=');
    if (eq < 0) continue;
    parts[segment.slice(0, eq).trim()] = segment.slice(eq + 1).trim();
  }
  return {
    endpoint: (parts['Endpoint'] ?? '').replace(/\/$/, ''),
    accessKey: parts['AccessKey'] ?? '',
  };
}

// Self-contained base64url encoder — RN/Hermes has no global `btoa`.
const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function b64url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += BASE64_CHARS[b0 >> 2];
    out += BASE64_CHARS[((b0 & 0x03) << 4) | (b1 === undefined ? 0 : b1 >> 4)];
    out += b1 === undefined ? '' : BASE64_CHARS[((b1 & 0x0f) << 2) | (b2 === undefined ? 0 : b2 >> 6)];
    out += b2 === undefined ? '' : BASE64_CHARS[b2 & 0x3f];
  }
  return out.replace(/\+/g, '-').replace(/\//g, '_');
}

function buildClientAccessUrl(endpoint: string, accessKey: string, userId: string): string {
  const audience = `${endpoint}/client/hubs/${HUB}`;
  const now = Math.floor(Date.now() / 1000);
  const encoder = new TextEncoder();

  const header = b64url(encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payload = b64url(
    encoder.encode(
      JSON.stringify({
        aud: audience,
        iat: now,
        exp: now + 3600,
        sub: userId,
        role: ['webpubsub.joinLeaveGroup', 'webpubsub.sendToGroup'],
      })
    )
  );

  const sigInput = encoder.encode(`${header}.${payload}`);
  const keyBytes = encoder.encode(accessKey);
  const signature = b64url(hmac(sha256, keyBytes, sigInput));

  const token = `${header}.${payload}.${signature}`;
  return `${audience.replace('https://', 'wss://')}?access_token=${token}`;
}

interface WpsGroupMessage {
  type: 'message';
  from: 'group';
  group: string;
  fromUserId: string;
  dataType: 'json';
  data: GameMsg;
}

type MsgHandler = (msg: GameMsg) => void;
type StatusHandler = (s: 'connected' | 'disconnected' | 'error') => void;

class WsService {
  private ws: WebSocket | null = null;
  private currentGroup: string | null = null;
  private myUserId = '';
  private ackId = 0;
  private msgHandlers = new Set<MsgHandler>();
  private statusHandlers = new Set<StatusHandler>();

  async connect(userId: string): Promise<void> {
    this.disconnect();

    const cs = process.env.EXPO_PUBLIC_WS_HOST ?? '';
    const { endpoint, accessKey } = parseConnectionString(cs);
    if (!endpoint || !accessKey) throw new Error('EXPO_PUBLIC_WS_HOST connection string is missing or invalid');

    const url = buildClientAccessUrl(endpoint, accessKey, userId);
    this.myUserId = userId;

    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url, 'json.webpubsub.azure.v1');
      this.ws = ws;

      ws.onopen = () => {
        this.statusHandlers.forEach((h) => h('connected'));
        resolve();
      };

      ws.onmessage = (ev) => {
        try {
          const envelope = JSON.parse(ev.data as string) as Record<string, unknown>;
          if (envelope['type'] === 'message' && envelope['from'] === 'group') {
            const msg = envelope as unknown as WpsGroupMessage;
            if (msg.fromUserId === this.myUserId) return; // filter own echo
            this.msgHandlers.forEach((h) => h(msg.data));
          }
        } catch {
          // malformed message — ignore
        }
      };

      ws.onerror = () => {
        this.statusHandlers.forEach((h) => h('error'));
        reject(new Error('WebSocket connection error'));
      };

      ws.onclose = () => this.statusHandlers.forEach((h) => h('disconnected'));
    });
  }

  joinGroup(group: string): void {
    this.currentGroup = group;
    this.ws?.send(JSON.stringify({ type: 'joinGroup', group, ackId: ++this.ackId }));
  }

  send(msg: GameMsg): void {
    if (!this.currentGroup || this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({ type: 'sendToGroup', group: this.currentGroup, ackId: ++this.ackId, dataType: 'json', data: msg })
    );
  }

  disconnect(): void {
    this.ws?.close();
    this.ws = null;
    this.currentGroup = null;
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
