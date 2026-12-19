// Server-side helpers for /api/mqtt-token: JWT signing for EMQX, request
// validation and a per-instance rate limiter. Uses node:crypto only.
import { createHmac } from 'node:crypto';

/** Same prefix as the clients' transport; the ACL below must match what they use. */
export const TOPIC_PREFIX = 'ultimate-tricki/rooms/';
export const TOKEN_TTL_SECONDS = 15 * 60;
/** The broker's clock may lag ours; its `nbf` check should not reject a fresh token. */
const NOT_BEFORE_SKEW_SECONDS = 30;
const MIN_SECRET_LENGTH = 32;

const ROOM_CODE = /^[A-Za-z0-9]{3}-[A-Za-z0-9]{3}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type TokenTarget = { kind: 'room'; code: string } | { kind: 'match'; matchId: string };

export function parseTokenRequest(body: unknown): TokenTarget | null {
  if (typeof body !== 'object' || body === null) return null;
  const { room, matchId } = body as { room?: unknown; matchId?: unknown };
  if (typeof room === 'string' && matchId === undefined && ROOM_CODE.test(room)) return { kind: 'room', code: room };
  if (typeof matchId === 'string' && room === undefined && UUID.test(matchId)) return { kind: 'match', matchId: matchId.toLowerCase() };
  return null;
}

export function topicFor(target: TokenTarget): string {
  return TOPIC_PREFIX + (target.kind === 'room' ? target.code : target.matchId);
}

export interface SignedBrokerToken {
  token: string;
  /** Epoch milliseconds. */
  expiresAt: number;
}

const b64url = (input: string | Buffer): string => Buffer.from(input).toString('base64url');

/** HS256 JWT whose `acl` claim lets the holder publish and subscribe to one topic and nothing else. */
export function signBrokerToken(opts: { secret: string; keyId?: string; userId: string; topic: string; nowMs: number }): SignedBrokerToken {
  const iat = Math.floor(opts.nowMs / 1000);
  const exp = iat + TOKEN_TTL_SECONDS;
  const header = { alg: 'HS256', typ: 'JWT', ...(opts.keyId ? { kid: opts.keyId } : {}) };
  const claims = {
    sub: opts.userId,
    username: opts.userId,
    iat,
    nbf: iat - NOT_BEFORE_SKEW_SECONDS,
    exp,
    acl: [
      { permission: 'allow', action: 'pub', topic: opts.topic, qos: [0, 1] },
      { permission: 'allow', action: 'sub', topic: opts.topic, qos: [0, 1] },
    ],
  };
  const unsigned = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
  const signature = createHmac('sha256', opts.secret).update(unsigned).digest('base64url');
  return { token: `${unsigned}.${signature}`, expiresAt: exp * 1000 };
}

export function isUsableSecret(secret: string | undefined): secret is string {
  return typeof secret === 'string' && secret.length >= MIN_SECRET_LENGTH;
}

// ── Rate limiting ────────────────────────────────────────────────────────────
// In memory: each server instance counts on its own, so a deployment with N
// warm instances allows up to N times the limit. It slows down guessing room
// codes; it is not a hard guarantee.

export interface RateLimiter {
  /** Counts a hit; false once `key` is over the limit for the current window. */
  hit(key: string, nowMs: number): boolean;
}

export function createRateLimiter(limit: number, windowMs: number): RateLimiter {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return {
    hit(key, nowMs) {
      if (buckets.size > 5000) {
        for (const [k, b] of buckets) if (b.resetAt <= nowMs) buckets.delete(k);
      }
      const bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= nowMs) {
        buckets.set(key, { count: 1, resetAt: nowMs + windowMs });
        return true;
      }
      bucket.count += 1;
      return bucket.count <= limit;
    },
  };
}
