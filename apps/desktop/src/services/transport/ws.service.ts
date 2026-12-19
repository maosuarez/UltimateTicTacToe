// ws.service.ts — EMQX MQTT (over WebSocket) client for online multiplayer.
// The relay logic (scoped credential, renewal, room-to-match move) is shared by
// the three apps in @ultimate-tricki/game-core; this file only supplies mqtt.js,
// the credential source and the app's message type. The broker login comes from
// the web app's /api/mqtt-token; none is built into this app.
import mqtt from 'mqtt';
import { BrokerTransport, adaptMqttClient, requestBrokerCredential, type BrokerCredential } from '@ultimate-tricki/game-core';
import type { GameMsg } from '@/types/network.types';
import { supabaseService } from '@/services/supabase.service';

const webAppUrl = (import.meta.env.VITE_WEB_APP_URL as string | undefined) ?? 'http://localhost:3000';
const CONNECT_TIMEOUT_MS = 10_000;

async function getAccessToken(): Promise<string | null> {
  try {
    return (await supabaseService.auth.getCurrentSession())?.accessToken ?? null;
  } catch {
    return null;
  }
}

export const wsService = new BrokerTransport<GameMsg>({
  getCredential: (group) => requestBrokerCredential({ baseUrl: webAppUrl, getAccessToken }, group),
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
