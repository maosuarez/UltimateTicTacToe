# Design

## Context

See proposal.md - Why. The app uses EMQX over secure WebSocket, on the project owner's own domain. That suggests a self-hosted broker, but its version and configuration have not been checked. A room uses the topic `ultimate-tricki/rooms/<code>`. When an authoritative match starts, both clients move to `ultimate-tricki/rooms/<match id>`.

## Goals / Non-Goals

**Goals:** limit what a leaked credential can do, in both time and reach.

**Non-Goals:** protecting a room from someone who was given its code.

## Decisions

- **JWT signed by the server and checked by the broker.** It needs no call per connection. EMQX 5 reads topic permissions from the token's `acl` claim ([ACL docs](https://docs.emqx.com/en/emqx/latest/access-control/authn/acl.html)). An HTTP check from the broker was the alternative; use it if the installed version cannot do this.
- **Deny by default.** Configure the broker to refuse any topic that no rule allows. Otherwise the limits in the token do not stop access to other rooms.
- **Expect a disconnect at expiry.** Since EMQX 5.7, `disconnect_after_expire` is on by default ([JWT docs](https://docs.emqx.com/en/emqx/latest/access-control/authn/jwt.html)). Keep it on, so that old credentials stop working, and renew at least 2 minutes before expiry.
- **`POST /api/mqtt-token`** with the Supabase access token and a room code or match id. It checks the session with Supabase, and for a match it checks that the user is a participant. It returns the broker address and a token valid for 15 minutes, with publish and subscribe limited to one topic.
- **The room code is the permission to enter a room.** Codes are short, so limit requests per user and per address to make guessing impractical.
- **Connect before disconnecting.** To renew, or to move from room to match, the client opens a second connection, subscribes, and then closes the first. Because a message may arrive twice, moves are identified by move number and chat by a message id. Receivers must accept messages without an id from older clients.
- **The signing key exists only on the server and in the broker,** and supports two active keys for rotation.

## Risks / Trade-offs

- [Old desktop and mobile versions stop connecting when the password changes] → keep both methods until those versions are retired, and announce the date. The weakness remains until then.
- [The endpoint becomes necessary for online play] → local play does not depend on it, and failures use the states from `surface-web-room-connection-failures`.
- [Server and broker clocks differ] → allow 30 seconds.

## Migration Plan

Follow the rollout tasks in order. Until the shared password is changed, any step can be rolled back by releasing the earlier client.
