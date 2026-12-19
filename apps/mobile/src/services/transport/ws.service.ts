// ws.service.ts — EMQX MQTT (over WebSocket) client for online multiplayer.
// The relay logic (scoped credential, renewal, room-to-match move) is shared by
// the three apps in @ultimate-tricki/game-core; this file only supplies mqtt.js,
// the credential source and the app's message type. The broker login comes from
// the web app's /api/mqtt-token; none is built into this app.
//
// mqtt.js resolves its "react-native" package-exports condition to a pure-JS
// build that talks to the broker over RN's global `WebSocket` — no Node
// net/tls sockets involved, same transport as the browser build uses.
import mqtt from 'mqtt';
import { BrokerConnectError, BrokerTransport, adaptMqttClient, requestBrokerCredential, type BrokerCredential } from '@ultimate-tricki/game-core';
import type { GameMsg } from '../../types/network.types';
import { supabaseService } from '../supabase.service';

// Without it the request has no host and fails as a connection error.
const webAppUrl = process.env.EXPO_PUBLIC_WEB_APP_URL ?? '';
const CONNECT_TIMEOUT_MS = 10_000;

/** Thrown by connect(); `reason` tells the lobby what to say. */
export const WsConnectError = BrokerConnectError;

// The credential request has no deadline of its own: a server that never answers would leave the lobby connecting forever.
const timedFetch: typeof fetch = (input, init) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CONNECT_TIMEOUT_MS);
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
};

async function getAccessToken(): Promise<string | null> {
  try {
    return (await supabaseService.auth.getCurrentSession())?.accessToken ?? null;
  } catch {
    return null;
  }
}

export const wsService = new BrokerTransport<GameMsg>({
  getCredential: (group) => requestBrokerCredential({ baseUrl: webAppUrl, getAccessToken, fetchFn: timedFetch }, group),
  openClient: (credential: BrokerCredential, clientId: string) =>
    adaptMqttClient(mqtt.connect(credential.url, {
      username: credential.username,
      password: credential.password,
      clientId,
      clean: true,
      reconnectPeriod: 2000,
      connectTimeout: CONNECT_TIMEOUT_MS,
    })),
  errorStatus: 'error',
});
