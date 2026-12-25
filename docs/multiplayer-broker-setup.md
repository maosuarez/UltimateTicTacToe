# Multiplayer broker credentials: setup and key rotation

Change: `openspec/changes/archive/2026-12-21-scope-multiplayer-broker-credentials`.

Clients no longer receive a shared broker password. They ask the web app
(`POST /api/mqtt-token`, Supabase session required, guests included) for a JWT
that is valid 15 minutes and allows publish/subscribe on **one topic**:
`ultimate-tricki/rooms/<room code>` or `ultimate-tricki/rooms/<match id>`.
EMQX checks the signature and enforces the `acl` claim; it needs no call back to
the web app.

```
client --Supabase access token--> /api/mqtt-token --HS256 JWT (acl: one topic)--> client --JWT as MQTT password--> EMQX
```

Clients renew 2 minutes before expiry and move from room to match by opening a
second connection, subscribing, and only then closing the first. Moves carry a
move number (`n`) and chat a message `id` (its content is a `code` of the shared phrase and sticker list, never text) so a copy delivered twice is applied once;
messages without them (older clients) are still accepted.

## 1. Web app (Vercel) variables

| Variable | Meaning |
|---|---|
| `MQTT_HOST`, `MQTT_WS_PORT`, `MQTT_WS_PATH` | Broker address returned to clients (already set). |
| `MQTT_JWT_SECRET` | HS256 key, at least 32 characters: `openssl rand -hex 32`. **Same value as in the broker.** |
| `MQTT_JWT_KID` | Optional key id put in the token header. |

While `MQTT_JWT_SECRET` is empty, `/api/mqtt-token` answers `503 {"error":"signing_key_not_configured"}`
and there is no online play. A weak key (< 32 chars) or a missing broker address answers 500.

Rate limit: 20 requests/minute per user and 60/minute per address, **in memory of
each server instance** (Vercel may run several, so the real limit is a multiple of
these). It slows down guessing of the 6-character room codes; it is not a hard
guarantee. A shared counter would need a new hosted store and was left out.

Desktop and mobile need the web app's URL: `VITE_WEB_APP_URL` (desktop, already
passed by `release.yml`) and `EXPO_PUBLIC_WEB_APP_URL` (mobile, must be set in the
EAS/local build environment; without it online play fails as a connection error).
The Tauri CSP already allows `https://ultimate-tic-tac-toe-web-eight.vercel.app` and
`https://ultimate.maosuarez.com`; if the web app moves to another origin, add it to
`connect-src` in `apps/desktop/src-tauri/tauri.conf.json`.

## 2. EMQX configuration

Tested against EMQX 6.2.1 (`emqx/emqx:latest` at the time; the design asked for 5.7+,
the same settings exist in 5.x). **Check the version of your broker first.**

1. **JWT authenticator** (Dashboard > Access Control > Authentication, or API):

   ```hocon
   authentication = [
     {
       mechanism = jwt
       from = password                  # the JWT is the MQTT password
       algorithm = "hmac-based"
       secret = "<MQTT_JWT_SECRET>"
       use_jwks = false
       acl_claim_name = acl
       disconnect_after_expire = true   # default since 5.7; keep it on
       verify_claims = { username = "${username}" }   # token only works for its owner
     }
   ]
   ```
   `verify_claims` is not applied when set through environment variables; use the
   Dashboard, the REST API or `emqx.conf`.
2. **Deny by default.** `authorization.no_match = deny`. Then **remove the catch-all
   allow rule at the end of the default ACL file** (`etc/acl.conf`: `{allow, all}`,
   in 6.x `{allow, {security_profile, legacy}}`), otherwise every client can reach every
   topic and the token limits mean nothing. Keep the
   system topics closed:

   ```erlang
   {deny, all, subscribe, ["$SYS/#", {eq, "#"}, {eq, "+/#"}]}.
   ```
3. The `acl` claim of the token and the file rules are evaluated together; a topic that no
   rule allows is denied.

### What was verified (throwaway container, not your broker)

EMQX 6.2.1 in a container with the configuration above, driven by the real
`/api/mqtt-token` handler and the real shared transport:

- a token for room A subscribes to room A; room B, `ultimate-tricki/rooms/#`, `#` and `$SYS/#` are refused;
- publishing into room B with a room A token reaches nobody;
- an expired token, a wrong signature and a username different from the token's are refused at CONNECT;
- a connection is closed by the broker when its token expires;
- 150 messages sent while the receiver renews its credential arrive complete and in order; same when the sender renews;
- 80 alternating moves across the room-to-match change arrive on both sides, and the room token cannot subscribe to the match topic.

## 3. The shared login is gone

Until December 2026 `/api/mqtt-config` gave every client the same broker login. The endpoint, the client
fallback, `MQTT_USERNAME` and `MQTT_PASSWORD` were removed. Versions of the apps that only know that
endpoint cannot play online and have to be updated.

## 4. Key rotation

The broker accepts several keys at once (an authenticator chain); the web app signs with one.

1. Add a **second** JWT authenticator to the broker with the new secret (both are now accepted).
2. Set `MQTT_JWT_SECRET` to the new value (and `MQTT_JWT_KID` if you use it) in Vercel, redeploy.
3. Wait at least 20 minutes (15 minute tokens plus the renewal margin) so no token signed with the old key is in use.
4. Remove the old authenticator from the broker.

If the key leaks: do steps 1-2 immediately and shorten step 3; connections using the old key stay
until their token expires (at most 15 minutes) or you remove the old authenticator.

## 5. Troubleshooting

| Symptom | Likely cause |
|---|---|
| Clients connect but nothing is delivered | `acl_claim_name` differs from `acl`, or a catch-all deny hides the JWT rules. |
| Everything is allowed for everybody | `no_match` is `allow`, or the default ACL file still has its catch-all allow rule. |
| `CONNACK not authorized` right after connecting | Secret differs between Vercel and broker, broker clock more than 30 s ahead, or `verify_claims` username mismatch. |
| Players drop every 15 minutes | Renewal fails: check that `/api/mqtt-token` answers (429 means the rate limit was hit). |
