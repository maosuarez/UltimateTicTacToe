# Design

## Context

Mobile already had a MQTT relay, a trimmed Supabase service and a four-screen switcher (see proposal.md). Web already implements the server-authoritative flow in `useOnlineGame`, `network.store`, `gameStore` and `supabase.service`; `packages/game-core` holds clock and termination helpers.

## Goals / Non-Goals

**Goals:** mobile parity with web contracts without forking protocol; keep screens small and layered (Screen → hook → store/service).

**Non-Goals:** moving the per-app stores into shared packages; adding a navigation library.

## Decisions

- **Port, don't share, stores and hook.** Mobile copies web's `useOnlineGame`, stores and message types with mobile adaptations (`newId()` instead of `crypto.randomUUID`). Alternative: extract to a package — rejected for now because stores depend on app-specific services and the shared-package boundary check; revisit if a third divergence appears.
- **Keep `useState` screen switching** and add a `TabBar`; no react-navigation, matching the earlier simplicity decision. Match screens hide the bar.
- **Social views read through `supabaseService` via a small `useAsyncData` hook** instead of one store per view; data is view-local and refetched on mount.
- **Initials avatar** on mobile; preset SVG avatars are deferred.
- **Online screen split into `components/online/*`** (menu, room list, lobby, match, result), each under 150 lines.

## Risks / Trade-offs

- Duplicated online logic across web and mobile may drift; mitigated by shared `GameMsg` shape and tests on mobile stores/hook.
- Online behavior was verified through unit tests and UI states seeded in the store, not against a live broker and Supabase.
- Language preference is stored but mobile strings are not yet translated.
