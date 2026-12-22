# Ultimate Tic Tac Toe

> High-performance Ultimate Tic Tac Toe application built with **Tauri v2 + React 19 + TypeScript + Zustand + Rust + Supabase**.

[![Tauri](https://img.shields.io/badge/Tauri-v2-blue)](https://v2.tauri.app)
[![React](https://img.shields.io/badge/React-19-61dafb)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6)](https://typescriptlang.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## What is Ultimate Tic Tac Toe?

A high-performance implementation of **Ultimate Tic Tac Toe** for native desktop, Android and web browsers. It supports local pass-and-play, AI matches and real-time multiplayer.

| Ways to play | Desktop | Mobile | Web |
|---|---|---|---|
| Local pass-and-play | ✅ | ✅ | ✅ |
| Online multiplayer | ✅ | ✅ | ✅ |
| Built-in AI bots (easy, medium, hard), offline | ✅ | ✅ | — |
| AI Builder models and Python agents | ✅ | — | — |

The visual design is dark-first and focused: the board dominates the interface with clean, responsive feedback.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Desktop Native | Tauri v2 (Rust) |
| Mobile | Expo + React Native |
| Frontend UI | React 19 + TypeScript |
| Build & Bundler | Vite 7 |
| State Management | Zustand 5 |
| Styling | Tailwind CSS + CSS Variables |
| Backend & Cloud | Supabase (Auth, PostgreSQL, Realtime) |
| Multiplayer Transport | MQTT over WebSocket |
| Package Manager | `pnpm` (Strictly required) |
| Testing | Vitest (desktop, web, packages), Jest (mobile), `cargo test` (Rust) |

---

## Quick Start

### Prerequisites

- **Node.js**: 22 (>= 22.22.2), 24 (>= 24.15) or 26+
- **pnpm**: >= 9.x (`npm install -g pnpm` or `corepack enable`)
- **Rust**: Latest stable (`rustup update stable`)
- **System Dependencies** for Tauri: See [Tauri Prerequisites Guide](https://v2.tauri.app/start/prerequisites/)

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/maosuarez/UltimateTicTacToe.git
cd UltimateTicTacToe

# 2. Install dependencies
pnpm install

# 3. Web (Next.js) — http://localhost:3000
pnpm --filter @ultimate-tricki/web dev

# 4. Desktop (Tauri v2 native core)
pnpm tauri dev

# 5. Mobile (Expo — opens Metro bundler with QR/emulator menu)
pnpm --filter @ultimate-tricki/mobile start
# o para cuando estas en WSL
pnpm --filter @ultimate-tricki/mobile start --tunnel

# 6. Build Standalone Web Distribution (desktop frontend as a static site)
pnpm run build:web

# 7. Build Native Desktop App
pnpm tauri build
```

> **Linux/WSL2 note:** the `tauri` script already sets `LIBGL_ALWAYS_SOFTWARE=1` and
> `WEBKIT_DISABLE_DMABUF_RENDERER=1` to work around a blank/white WebKitGTK window
> caused by Mesa/Zink failing to find a GPU device under WSLg. No extra env vars needed.

---

## Specification & Single Source of Truth (OpenSpec)

All architecture, game rules, contracts, and system capabilities reside formally in **`openspec/specs/`**:

| Capability | Location | Description |
|---|---|---|
| Architecture | `openspec/specs/architecture/spec.md` | Layering, unidirectional data flow, and persistence |
| Game Engine | `openspec/specs/game-engine/spec.md` | 3×3 sub-board rules, validation, turns, and replays |
| Desktop Native | `openspec/specs/desktop-native/spec.md` | Tauri v2 IPC, SQLite, and Python agent runner |
| Cloud Backend | `openspec/specs/cloud-backend/spec.md` | Supabase Auth, PostgreSQL, Achievements, and Social |
| AI Engine | `openspec/specs/ai-engine/spec.md` | Built-in bots on desktop (Rust) and mobile (TypeScript), custom models, and Python runtime bridge |
| Mobile Native | `openspec/specs/mobile-native/spec.md` | Mobile screens, on-device AI opponents, storage, and touch layout |
| Multiplayer | `openspec/specs/multiplayer/spec.md` | WebSocket transport, room lifecycle, and synchronization |
| UI Design System | `openspec/specs/ui-design-system/spec.md` | Dark-first design tokens, layout, and Web Audio |
| Web Distribution | `openspec/specs/web-distribution/spec.md` | Browser runtime adaptation and graceful native degradation |
| Project Governance | `openspec/specs/project-governance/spec.md` | Contribution workflows, Code of Conduct, and security policies |

### Developer & Agent Guides
- **`CONTRIBUTING.md`**: Contribution workflow, OpenSpec usage, and PR guidelines.
- **`AGENTS.md`**: Master engineering guide, specialized agent roles (`game-agent`, `ui-agent`, etc.), and code conventions.
- **`CLAUDE.md`**: Entry point for Claude Code referencing `@AGENTS.md`.

---

## Supported Platforms

| Platform | Support |
|---|---|
| Windows 10 / 11 | ✅ Native |
| macOS 12+ | ✅ Native |
| Linux (Ubuntu, Fedora, Arch) | ✅ Native |
| Android | ✅ Native (Expo) |
| Modern Web Browsers (Chrome, Firefox, Safari, Edge) | ✅ Web Mode |

Supported desktop resolutions: 1280×720 up to 4K / ultrawide displays.

---

## License

This project is licensed under the [MIT License](LICENSE).
