# Design

## Context

See proposal.md - Why. The app already uses Supabase Realtime for friendships and match presence, and the `cloud-backend` spec requires reference-counted channels.

## Goals / Non-Goals

**Goals:** private presence without polling or writing to tables.

**Non-Goals:** one global list of online users.

## Decisions

- **One private channel per user**, `presence:user:<user id>`. The user publishes there and each friend subscribes. A single shared channel was rejected because it would show every user to everyone.
- **Row Level Security on `realtime.messages`** decides access: only the owner may publish, and the owner and accepted friends may read. A database heartbeat was rejected because it adds constant writes.
- **Subscribe to at most 50 friends at once**, with those visible on the page first. Others are shown without a status instead of as offline.
- **The service returns only a status value.** Text belongs to the interface.

## Risks / Trade-offs

- [Access is checked when joining a channel, so a removed friend may keep an open one] → both clients leave when the friendship is deleted, and tokens are checked again when they refresh.
- [Many friends mean many channels] → the limit above; check the plan's Realtime limits before release.
- [Older clients look offline] → say so in the release notes.

## Migration Plan

Apply the policies first, then release the web app. Ask the project owner before changing the hosted database. To roll back, release the earlier client and drop the policies.
