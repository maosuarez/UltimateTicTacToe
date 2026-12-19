// Issues a short-lived EMQX credential scoped to one room or match.
// Requires a Supabase session (guests have one). Error codes the clients rely on:
//   503 signing_key_not_configured -> transition only: clients use /api/mqtt-config
//   anything else                  -> a real error, clients must not fall back
import { NextResponse } from 'next/server';
import { supabaseService } from '@/services/supabase.service';
import { corsHeaders } from '@/services/apiCors';
import { createRateLimiter, isUsableSecret, parseTokenRequest, signBrokerToken, topicFor } from '@/services/brokerToken.service';

const METHODS = 'POST, OPTIONS';
const perUser = createRateLimiter(20, 60_000);
const perAddress = createRateLimiter(60, 60_000);

function clientAddress(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
}

function bearerToken(req: Request): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(req.headers.get('authorization') ?? '');
  return match ? match[1] : null;
}

export function OPTIONS(req: Request): NextResponse {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req, METHODS) });
}

export async function POST(req: Request): Promise<NextResponse> {
  const headers = { ...corsHeaders(req, METHODS), 'Cache-Control': 'no-store' };
  const fail = (status: number, error: string, extra: Record<string, string> = {}): NextResponse =>
    NextResponse.json({ error }, { status, headers: { ...headers, ...extra } });

  const now = Date.now();
  if (!perAddress.hit(clientAddress(req), now)) return fail(429, 'rate_limited', { 'Retry-After': '60' });

  const accessToken = bearerToken(req);
  if (!accessToken) return fail(401, 'not_authenticated');
  const userId = await supabaseService.broker.userIdWithToken(accessToken);
  if (!userId) return fail(401, 'not_authenticated');
  if (!perUser.hit(userId, now)) return fail(429, 'rate_limited', { 'Retry-After': '60' });

  let target;
  try {
    target = parseTokenRequest(await req.json());
  } catch {
    target = null;
  }
  if (!target) return fail(400, 'invalid_request');

  const secret = process.env.MQTT_JWT_SECRET;
  if (!secret) return fail(503, 'signing_key_not_configured');
  if (!isUsableSecret(secret)) return fail(500, 'signing_key_invalid');
  const { MQTT_HOST: host, MQTT_WS_PORT: wsPort, MQTT_WS_PATH: wsPath } = process.env;
  if (!host || !wsPort || !wsPath) return fail(500, 'broker_not_configured');

  if (target.kind === 'match') {
    try {
      if (!(await supabaseService.broker.isMatchParticipantWithToken(accessToken, target.matchId))) return fail(403, 'not_a_participant');
    } catch (err) {
      console.error('[api/mqtt-token] participant lookup failed:', err);
      return fail(502, 'lookup_failed');
    }
  }

  const { token, expiresAt } = signBrokerToken({ secret, keyId: process.env.MQTT_JWT_KID, userId, topic: topicFor(target), nowMs: now });
  return NextResponse.json({ host, wsPort, wsPath, username: userId, token, expiresAt }, { headers });
}
