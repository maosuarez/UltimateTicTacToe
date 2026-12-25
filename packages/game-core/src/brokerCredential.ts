// Fetches the credential for one room or match from the web app's
// /api/mqtt-token. Shared by web, desktop and mobile.

export type BrokerFailureReason = 'config' | 'broker';

export class BrokerConnectError extends Error {
  constructor(readonly reason: BrokerFailureReason, message: string) {
    super(message);
    this.name = 'BrokerConnectError';
  }
}

export interface BrokerCredential {
  url: string;
  username: string;
  password: string;
  /** Epoch milliseconds. */
  expiresAt: number;
}

export interface CredentialSource {
  /** Origin of the web app, without a trailing slash; empty on the web, where the API is same-origin. */
  baseUrl: string;
  getAccessToken: () => Promise<string | null>;
  fetchFn?: typeof fetch;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function endpoint(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}${path}`;
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

function toCredential(body: unknown): BrokerCredential | null {
  if (typeof body !== 'object' || body === null) return null;
  const b = body as Record<string, unknown>;
  const host = str(b.host);
  const wsPort = typeof b.wsPort === 'number' ? String(b.wsPort) : str(b.wsPort);
  const wsPath = str(b.wsPath);
  const username = str(b.username);
  const password = str(b.token);
  if (!host || !wsPort || !wsPath || !username || !password || typeof b.expiresAt !== 'number') return null;
  return { url: `wss://${host}:${wsPort}${wsPath}`, username, password, expiresAt: b.expiresAt };
}

async function readJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Asks for a credential limited to `group` (a room code or a match id).
 */
export async function requestBrokerCredential(source: CredentialSource, group: string): Promise<BrokerCredential> {
  const doFetch = source.fetchFn ?? fetch;
  const fail = (what: string): BrokerConnectError => new BrokerConnectError('config', `Broker credential: ${what}`);
  try {
    const accessToken = await source.getAccessToken();
    if (!accessToken) throw fail('no session');
    const res = await doFetch(endpoint(source.baseUrl, '/api/mqtt-token'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(UUID.test(group) ? { matchId: group } : { room: group }),
    });
    const body = await readJson(res);
    if (res.ok) {
      const credential = toCredential(body);
      if (credential) return credential;
      throw fail('malformed response');
    }
    const code = typeof body === 'object' && body !== null ? (body as { error?: unknown }).error : undefined;
    throw fail(`${res.status} ${String(code ?? '')}`.trim());
  } catch (err) {
    throw err instanceof BrokerConnectError ? err : fail('network error');
  }
}
