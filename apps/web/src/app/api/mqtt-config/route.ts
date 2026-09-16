// Serves MQTT broker connection config from server-only env vars (no
// NEXT_PUBLIC_ prefix), so the credential is never baked into the static JS
// bundle — it's only returned via a live request to this route. This does not
// add per-user scoping (it's still the same shared broker credential every
// client gets), it only avoids the "secret permanently embedded in a public,
// bot-scannable build artifact" exposure class that a NEXT_PUBLIC_ var has.
// A real per-session credential would need server-issued short-lived tokens,
// which requires broker-side (EMQX) JWT auth configuration — out of scope here.
import { NextResponse } from 'next/server';

export function GET(): NextResponse {
  const host = process.env.MQTT_HOST;
  const wsPort = process.env.MQTT_WS_PORT;
  const wsPath = process.env.MQTT_WS_PATH;
  const username = process.env.MQTT_USERNAME;
  const password = process.env.MQTT_PASSWORD;

  if (!host || !wsPort || !wsPath || !username || !password) {
    return NextResponse.json({ error: 'MQTT_* environment variables are missing or invalid' }, { status: 500 });
  }

  return NextResponse.json({ host, wsPort, wsPath, username, password });
}
