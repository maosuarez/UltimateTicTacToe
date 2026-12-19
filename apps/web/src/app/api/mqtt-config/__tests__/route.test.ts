import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, OPTIONS } from '../route';

const get = (origin?: string): Request => new Request('http://localhost/api/mqtt-config', { headers: origin ? { origin } : {} });

beforeEach(() => {
  for (const [k, v] of Object.entries({ MQTT_HOST: 'h', MQTT_WS_PORT: '443', MQTT_WS_PATH: '/mqtt', MQTT_USERNAME: 'u', MQTT_PASSWORD: 'p' })) vi.stubEnv(k, v);
});

describe('legacy /api/mqtt-config', () => {
  it('still serves the shared login during the transition', async () => {
    const res = GET(get());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ host: 'h', wsPort: '443', wsPath: '/mqtt', username: 'u', password: 'p' });
  });

  it('answers 500 when it is not configured', () => {
    vi.stubEnv('MQTT_PASSWORD', '');
    expect(GET(get()).status).toBe(500);
  });

  it('answers CORS for the desktop origins only', () => {
    expect(GET(get('tauri://localhost')).headers.get('access-control-allow-origin')).toBe('tauri://localhost');
    expect(GET(get('https://evil.example')).headers.get('access-control-allow-origin')).toBeNull();
    expect(OPTIONS(get('http://tauri.localhost')).headers.get('access-control-allow-origin')).toBe('http://tauri.localhost');
  });
});
