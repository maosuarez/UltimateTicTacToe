import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const userIdWithToken = vi.fn();
const isMatchParticipantWithToken = vi.fn();
vi.mock('@/services/supabase.service', () => ({ supabaseService: { broker: { userIdWithToken, isMatchParticipantWithToken } } }));

const { POST, OPTIONS } = await import('../route');

const SECRET = 'x'.repeat(40);
const MATCH = '123e4567-e89b-42d3-a456-426614174000';
let ip = 0;

function req(body: unknown, headers: Record<string, string> = {}, address = `10.0.0.${++ip}`): Request {
  return new Request('http://localhost/api/mqtt-token', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer access', 'x-forwarded-for': address, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function claimsOf(token: string): { header: Record<string, unknown>; claims: Record<string, unknown>; validSignature: boolean } {
  const [h, c, sig] = token.split('.');
  return {
    header: JSON.parse(Buffer.from(h, 'base64url').toString()),
    claims: JSON.parse(Buffer.from(c, 'base64url').toString()),
    validSignature: createHmac('sha256', SECRET).update(`${h}.${c}`).digest('base64url') === sig,
  };
}

beforeEach(() => {
  userIdWithToken.mockReset().mockResolvedValue('user-1');
  isMatchParticipantWithToken.mockReset().mockResolvedValue(true);
  vi.stubEnv('MQTT_JWT_SECRET', SECRET);
  vi.stubEnv('MQTT_JWT_KID', '');
  vi.stubEnv('MQTT_HOST', 'broker.test');
  vi.stubEnv('MQTT_WS_PORT', '443');
  vi.stubEnv('MQTT_WS_PATH', '/mqtt');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('POST /api/mqtt-token', () => {
  it('rejects a request without a session and issues nothing', async () => {
    const res = await POST(req({ room: 'ABC-234' }, { authorization: '' }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'not_authenticated' });
    expect(userIdWithToken).not.toHaveBeenCalled();
  });

  it('rejects an invalid or expired session token', async () => {
    userIdWithToken.mockResolvedValue(null);
    const res = await POST(req({ room: 'ABC-234' }));
    expect(res.status).toBe(401);
    expect(JSON.stringify(await res.json())).not.toContain('token');
  });

  it('issues a 15 minute token limited to the room topic for a guest', async () => {
    const res = await POST(req({ room: 'ABC-234' }));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const body = await res.json();
    expect(body).toMatchObject({ host: 'broker.test', wsPort: '443', wsPath: '/mqtt', username: 'user-1' });
    const { header, claims, validSignature } = claimsOf(body.token);
    expect(validSignature).toBe(true);
    expect(header).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(claims).toMatchObject({ sub: 'user-1', username: 'user-1' });
    expect((claims.exp as number) - (claims.iat as number)).toBe(900);
    expect(body.expiresAt).toBe((claims.exp as number) * 1000);
    expect(claims.nbf).toBeLessThan(claims.iat as number);
    expect(claims.acl).toEqual([
      { permission: 'allow', action: 'pub', topic: 'ultimate-tricki/rooms/ABC-234', qos: [0, 1] },
      { permission: 'allow', action: 'sub', topic: 'ultimate-tricki/rooms/ABC-234', qos: [0, 1] },
    ]);
    expect(isMatchParticipantWithToken).not.toHaveBeenCalled();
  });

  it('puts the key id in the header when one is configured', async () => {
    vi.stubEnv('MQTT_JWT_KID', 'k2');
    const { header } = claimsOf((await (await POST(req({ room: 'ABC-234' }))).json()).token);
    expect(header).toMatchObject({ kid: 'k2' });
  });

  it('issues a match token to a participant', async () => {
    const res = await POST(req({ matchId: MATCH }));
    expect(res.status).toBe(200);
    expect(isMatchParticipantWithToken).toHaveBeenCalledWith('access', MATCH);
    expect((claimsOf((await res.json()).token).claims.acl as Array<{ topic: string }>).map((a) => a.topic)).toEqual([
      `ultimate-tricki/rooms/${MATCH}`, `ultimate-tricki/rooms/${MATCH}`,
    ]);
  });

  it('refuses a match to someone who is not playing it', async () => {
    isMatchParticipantWithToken.mockResolvedValue(false);
    const res = await POST(req({ matchId: MATCH }));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'not_a_participant' });
  });

  it('answers 502, not 403, when the participant lookup itself fails', async () => {
    isMatchParticipantWithToken.mockRejectedValue(new Error('db down'));
    expect((await POST(req({ matchId: MATCH }))).status).toBe(502);
  });

  it.each([
    ['empty', {}],
    ['a wildcard room', { room: '#' }],
    ['a topic path', { room: '../ABC-234' }],
    ['both targets', { room: 'ABC-234', matchId: MATCH }],
    ['a non-uuid match', { matchId: 'abc' }],
    ['not json', 'nope'],
  ])('rejects %s with 400', async (_n, body) => {
    expect((await POST(req(body))).status).toBe(400);
  });

  it('answers 503 signing_key_not_configured when no signing key is set', async () => {
    vi.stubEnv('MQTT_JWT_SECRET', '');
    const res = await POST(req({ room: 'ABC-234' }));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'signing_key_not_configured' });
  });

  it('answers a different error, not the fallback signal, for a weak key or missing broker address', async () => {
    vi.stubEnv('MQTT_JWT_SECRET', 'short');
    const weak = await POST(req({ room: 'ABC-234' }));
    expect(weak.status).toBe(500);
    expect(await weak.json()).toEqual({ error: 'signing_key_invalid' });
    vi.stubEnv('MQTT_JWT_SECRET', SECRET);
    vi.stubEnv('MQTT_HOST', '');
    const noHost = await POST(req({ room: 'ABC-234' }));
    expect(noHost.status).toBe(500);
    expect(await noHost.json()).toEqual({ error: 'broker_not_configured' });
  });

  it('limits requests per user and per address', async () => {
    userIdWithToken.mockResolvedValue('busy-user');
    const statuses: number[] = [];
    for (let i = 0; i < 22; i++) statuses.push((await POST(req({ room: 'ABC-234' }))).status);
    expect(statuses.slice(0, 20).every((s) => s === 200)).toBe(true);
    expect(statuses.slice(20)).toEqual([429, 429]);

    userIdWithToken.mockResolvedValue('other-user');
    const same = '10.9.9.9';
    const byAddress: number[] = [];
    for (let i = 0; i < 62; i++) {
      userIdWithToken.mockResolvedValue(`u-${i}`);
      byAddress.push((await POST(req({ room: 'ABC-234' }, {}, same))).status);
    }
    expect(byAddress.slice(60)).toEqual([429, 429]);
    expect(userIdWithToken).toHaveBeenCalledTimes(22 + 60);
  });
});

describe('CORS on /api/mqtt-token', () => {
  it('allows the desktop origins on the response and the preflight', async () => {
    const res = await POST(req({ room: 'ABC-234' }, { origin: 'tauri://localhost' }));
    expect(res.headers.get('access-control-allow-origin')).toBe('tauri://localhost');
    const pre = OPTIONS(new Request('http://localhost/api/mqtt-token', { method: 'OPTIONS', headers: { origin: 'http://localhost:1420' } }));
    expect(pre.status).toBe(204);
    expect(pre.headers.get('access-control-allow-origin')).toBe('http://localhost:1420');
    expect(pre.headers.get('access-control-allow-headers')).toContain('Authorization');
  });

  it('gives an unknown origin no CORS headers, and a request without Origin (mobile) works', async () => {
    const evil = await POST(req({ room: 'ABC-234' }, { origin: 'https://evil.example' }));
    expect(evil.headers.get('access-control-allow-origin')).toBeNull();
    expect(OPTIONS(new Request('http://localhost/x', { method: 'OPTIONS', headers: { origin: 'https://evil.example' } })).headers.get('access-control-allow-origin')).toBeNull();
    expect((await POST(req({ room: 'ABC-234' }))).status).toBe(200);
  });
});
