# Proposal

## Why

Hoy el único acceso es email/username + contraseña (o invitado anónimo), lo que añade fricción de registro y abandono. Supabase Auth ya soporta proveedores OAuth (Google, GitHub); habilitarlos reduce la fricción sin infraestructura nueva.

## What Changes

- Habilitar los proveedores **Google** y **GitHub** en Supabase Auth (flujo OAuth 2.0 + PKCE). "SSO" aquí significa login social vía OAuth, no SAML empresarial.
- Añadir botones "Continuar con Google" / "Continuar con GitHub" en las pantallas de login de **web, desktop (Tauri) y mobile (Expo)**.
- Desktop: completar el callback OAuth vía deep link `tricki://auth/callback` (plugin `tauri-plugin-deep-link`) abriendo el navegador del sistema.
- Mobile: completar el callback vía esquema de la app con `expo-web-browser` + `expo-auth-session`/`Linking`.
- Web: callback en `/auth/callback` con intercambio de `code` por sesión.
- Migración SQL: `handle_new_user` toma `username` y avatar desde metadata del proveedor (`user_name`, `preferred_username`, `name`, `avatar_url`), manteniendo el sufijo anti-colisión existente.
- Vincular identidades con el mismo email verificado a una única cuenta.
- Permitir convertir una sesión anónima (invitado) en cuenta social vía `linkIdentity`, conservando historial.

## Capabilities

### New Capabilities
- `oauth-social-login`: inicio de sesión con proveedores OAuth de terceros (Google, GitHub) en todos los clientes, incluyendo callback por plataforma, aprovisionamiento de perfil, vinculación de identidades y manejo de errores.

### Modified Capabilities
- `cloud-backend`: el aprovisionamiento de perfil en `auth.users` debe aceptar metadata de proveedores OAuth (username y avatar) además del registro por email.

## Impact

- **Frontend**: `apps/{desktop,web,mobile}/src/services/supabase.service.ts` (nuevos `signInWithOAuth`, `linkIdentity`, `exchangeCodeForSession`), `userStore`, `LoginPage` / `LoginScreen` / `AuthGuard`.
- **Desktop Rust**: `apps/desktop/src-tauri` (plugin deep-link, esquema `tricki`, capabilities, CSP si aplica).
- **Mobile**: `app.json` (scheme), dependencias `expo-web-browser`, `expo-auth-session`.
- **Supabase**: `supabase/config.toml` (`[auth.external.google|github]`, `additional_redirect_urls`), nueva migración, configuración manual de OAuth Apps en Google Cloud Console y GitHub (credenciales solo en variables de entorno / dashboard, nunca en el repo).
- **Dependencias**: `@tauri-apps/plugin-deep-link`, `tauri-plugin-deep-link`, `expo-web-browser`, `expo-auth-session` (solo `pnpm`).
- **Specs**: nuevo `openspec/specs/oauth-social-login/`, delta en `cloud-backend`.

## Non-goals

- SAML / SSO empresarial, Apple, Discord, Microsoft u otros proveedores.
- Login con teléfono/OTP o passkeys.
- Eliminar el login por email/contraseña o por username.
- Migrar usuarios existentes a proveedores sociales de forma forzada.

## Acceptance Criteria

- Un usuario nuevo puede registrarse e iniciar sesión con Google y con GitHub en web, desktop y mobile, y obtiene perfil y `user_stats` automáticamente.
- Un usuario existente por email que entra con un proveedor con el mismo email verificado accede a la misma cuenta (sin duplicados).
- Un invitado anónimo puede vincular un proveedor y conserva su `auth.uid()` y partidas.
- Cancelar o fallar el flujo OAuth deja al usuario sin sesión y muestra un error recuperable.
- `pnpm tsc --noEmit` y `cargo check` pasan; las pruebas nuevas pasan.
