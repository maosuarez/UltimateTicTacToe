// LEGACY, transition only: serves the shared broker login to clients that
// predate /api/mqtt-token (and to newer ones while the signing key is not yet
// configured). Delete it, and MQTT_USERNAME/MQTT_PASSWORD, once old clients are
// retired — see docs/multiplayer-broker-setup.md.
import { NextResponse } from 'next/server';
import { corsHeaders } from '@/services/apiCors';

export function OPTIONS(req: Request): NextResponse {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req, 'GET, OPTIONS') });
}

export function GET(req: Request): NextResponse {
  const headers = corsHeaders(req, 'GET, OPTIONS');
  const host = process.env.MQTT_HOST;
  const wsPort = process.env.MQTT_WS_PORT;
  const wsPath = process.env.MQTT_WS_PATH;
  const username = process.env.MQTT_USERNAME;
  const password = process.env.MQTT_PASSWORD;

  if (!host || !wsPort || !wsPath || !username || !password) {
    return NextResponse.json({ error: 'MQTT_* environment variables are missing or invalid' }, { status: 500, headers });
  }

  return NextResponse.json({ host, wsPort, wsPath, username, password }, { headers });
}
