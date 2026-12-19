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
  /** Epoch milliseconds; null for the legacy shared login, which does not expire. */
  expiresAt: number | null;
}

export interface CredentialSource {
  /** Origin of the web app, without a trailing slash; empty on the web, where the API is same-origin. */
  baseUrl: string;
  getAccessToken: () => Promise<string | null>;
  fetchFn?: typeof fetch;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The only answer that makes a client use the legacy endpoint. */
const SIGNING_KEY_MISSING = 'signing_key_not_configured';

function endpoint(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}${path}`;
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

function toCredential(body: unknown, passwordKey: 'token' | 'password'): BrokerCredential | null {
  if (typeof body !== 'object' || body === null) return null;
  const b = body as Record<string, unknown>;
  const host = str(b.host);
  const wsPort = typeof b.wsPort === 'number' ? String(b.wsPort) : str(b.wsPort);
  const wsPath = str(b.wsPath);
  const username = str(b.username);
  const password = str(b[passwordKey]);
  if (!host || !wsPort || !wsPath || !username || !password) return null;
  const expiresAt = passwordKey === 'token' && typeof b.expiresAt === 'number' ? b.expiresAt : null;
  if (passwordKey === 'token' && expiresAt === null) return null;
  return { url: `wss://${host}:${wsPort}${wsPath}`, username, password, expiresAt };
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
 * Falls back to the legacy shared login only when the server says its signing
 * key is not configured yet; every other failure is an error.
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
      const credential = toCredential(body, 'token');
      if (credential) return credential;
      throw fail('malformed response');
    }
    const code = typeof body === 'object' && body !== null ? (body as { error?: unknown }).error : undefined;
    if (res.status !== 503 || code !== SIGNING_KEY_MISSING) throw fail(`${res.status} ${String(code ?? '')}`.trim());

    // Transition: the server has no signing key yet, so use the shared login.
    const legacy = await doFetch(endpoint(source.baseUrl, '/api/mqtt-config'));
    const credential = legacy.ok ? toCredential(await readJson(legacy), 'password') : null;
    if (credential) return credential;
    throw fail('legacy config unavailable');
  } catch (err) {
    throw err instanceof BrokerConnectError ? err : fail('network error');
  }
}
