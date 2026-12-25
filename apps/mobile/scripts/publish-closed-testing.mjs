// Publishes the newest internal testing version to the closed testing tracks.
// Google Play takes each version code once, so the bundle cannot be uploaded again
// for a second track: the version already uploaded is assigned to it instead.
// Env: GOOGLE_SERVICE_ACCOUNT_KEY (the JSON key itself).
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';

const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications';
const NOT_CLOSED = new Set(['production', 'beta', 'internal', 'qa']);

const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
const packageName = app.expo.android.package;
const key = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_KEY);

async function request(url, options) {
  const response = await fetch(url, options);
  const text = await response.text();
  if (!response.ok) throw new Error(`Google Play answered ${response.status}: ${text}`);
  return text ? JSON.parse(text) : {};
}

async function accessToken() {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iss: key.client_email,
    scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 600,
  })}`;
  const signature = createSign('RSA-SHA256').update(unsigned).sign(key.private_key, 'base64url');
  const { access_token } = await request('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`,
    }),
  });
  return access_token;
}

const token = await accessToken();
const play = (method, path, body) =>
  request(`${API}/${packageName}/edits${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });

const { id } = await play('POST', '', {});
const { tracks = [] } = await play('GET', `/${id}/tracks`);
for (const { track, releases = [] } of tracks) {
  const summary = releases.map((r) => `${r.versionCodes?.join('+') ?? 'no version'} ${r.status}`);
  console.log(`${track}: ${summary.join(', ') || 'empty'}`);
}

const versions = tracks
  .filter(({ track }) => track === 'internal' || track === 'qa')
  .flatMap(({ releases = [] }) => releases)
  .filter(({ status }) => status === 'completed')
  .flatMap(({ versionCodes = [] }) => versionCodes.map(Number));
if (versions.length === 0) throw new Error('Internal testing has no published version.');
const version = String(Math.max(...versions));

// "wear:production" and similar belong to other kinds of device.
const closed = tracks.filter(
  ({ track, releases = [] }) =>
    !NOT_CLOSED.has(track) && !track.includes(':') && releases.length > 0,
);
if (closed.length === 0) throw new Error('No closed testing track with a release was found.');

for (const { track } of closed) {
  await play('PUT', `/${id}/tracks/${encodeURIComponent(track)}`, {
    track,
    releases: [{ versionCodes: [version], status: 'completed' }],
  });
}
await play('POST', `/${id}:commit`);
console.log(`Version code ${version} sent to: ${closed.map(({ track }) => track).join(', ')}`);
