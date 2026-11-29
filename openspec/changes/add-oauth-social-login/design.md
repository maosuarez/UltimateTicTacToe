# Design

## Context

Ver proposal.md (Why). Estado actual: cada cliente (`apps/{desktop,web,mobile}/src/services/supabase.service.ts`) es el único importador de `@supabase/supabase-js` y expone `auth.signUp/signIn/signInAnonymously/signOut/onAuthStateChange`. `handle_new_user` (migración `20260923044217`) ya deriva username de metadata/email y reintenta con sufijo ante colisión; los invitados anónimos usan `signInAnonymously`. Desktop es Tauri v2 (identifier `com.tricki.app`, CSP restringida), mobile es Expo con `detectSessionInUrl: false`, web es Next.js.

## Goals / Non-Goals

**Goals:**
- Login Google/GitHub en los tres clientes con la misma API de servicio y mismo flujo de datos (UI → Hook → Store → Service → Supabase).
- Reutilizar el trigger y los stores existentes con cambios mínimos.

**Non-Goals:**
- Proveedores adicionales, SAML, MFA, UI de gestión de identidades más allá de vincular desde un invitado.

## Decisions

1. **OAuth nativo de Supabase (PKCE) en lugar de SAML SSO.** "SSO" del usuario = login social. SAML SSO exige plan Pro y es para empresas. *Alternativa:* Firebase/Auth0 → descartado, duplica el proveedor de identidad.

2. **Servicio por cliente, mismo contrato.** Añadir `auth.signInWithOAuth(provider)`, `auth.exchangeCodeForSession(url)` y `auth.linkIdentity(provider)` a cada `supabase.service.ts` (único importador de supabase-js). `provider` es la unión `'google' | 'github'` en `types/`. Errores mapeados a `SupabaseError`. El store (`userStore`) solo orquesta y reacciona a `onAuthStateChange`; no hay lógica OAuth en componentes.

3. **Callback por plataforma:**
   - **Web:** `redirectTo = ${origin}/auth/callback`; ruta Next que intercambia el `code` y redirige. Al ser `persistSession` configurable por cliente, se verifica que el cliente de navegador persista la sesión.
   - **Desktop:** `signInWithOAuth({ options: { skipBrowserRedirect: true, redirectTo: 'tricki://auth/callback' } })`, abrir la URL con `tauri-plugin-opener` (ya instalado) y recibir el callback con `tauri-plugin-deep-link` (+ single-instance para enrutar el deep link a la ventana existente en Windows/Linux). *Alternativa:* servidor loopback `127.0.0.1:<puerto>` → más piezas Rust y problemas de firewall; se descarta salvo que el deep link falle en Linux AppImage (ver Riesgos).
   - **Mobile:** `skipBrowserRedirect: true`, `WebBrowser.openAuthSessionAsync(url, redirectTo)` con `redirectTo` del esquema de `app.json`; al retornar, `exchangeCodeForSession`.

3b. **Cliente PKCE dedicado (decidido en implementación).** `flowType` es por cliente y cambiar el cliente principal a PKCE rompería los enlaces de confirmación/recuperación por email abiertos en otro navegador (el code verifier vive en el cliente que los pidió). Cada `supabase.service.ts` crea un segundo cliente `flowType: 'pkce'` (`storageKey: 'tricki-oauth'`, `autoRefreshToken: false`, `detectSessionInUrl: false`) solo para `signInWithOAuth`/`exchangeCodeForSession`; su verifier se guarda en `sessionStorage` (web, sobrevive al redirect) o en memoria (desktop/mobile) y la sesión obtenida se instala en el cliente principal con `setSession`. `linkIdentity` corre en el cliente principal (implícito) porque necesita la sesión del invitado; su callback trae `#access_token`, que `completeOAuthCallback` también acepta. En desktop, como no se puede detectar el cierre de la pestaña del navegador, la espera del deep link tiene botón Cancelar y timeout de 5 min.

4. **Aprovisionamiento en SQL, no en cliente.** Nueva migración que redefine `handle_new_user`: prioridad `raw_user_meta_data->>'username'` → `user_name` → `preferred_username` → email prefix → `Guest_*`; `avatar_url` desde `raw_user_meta_data->>'avatar_url'`. Se conserva el bucle de sufijo ante `unique_violation`. Se sanitiza el handle (caracteres permitidos por la validación de username existente) y se trunca a su longitud máxima antes de insertar. Sin impacto en perfiles existentes.

5. **Vinculación de identidades:** se usa el comportamiento por defecto de Supabase (vincular automáticamente por email verificado). Se exige que Google/GitHub se consideren solo con email verificado; no se desactiva el auto-linking pero se documenta. Invitados: `linkIdentity` (requiere `enable_manual_linking = true` en `config.toml`).

6. **Configuración y secretos:** `[auth.external.google]` y `[auth.external.github]` en `config.toml` con `client_id`/`secret` por `env(...)`; `additional_redirect_urls` incluye `tricki://auth/callback`, el esquema mobile y `/auth/callback` web (local y producción). Las OAuth Apps se crean manualmente en Google Cloud Console / GitHub; el callback registrado en el proveedor es `https://<project>.supabase.co/auth/v1/callback`.

7. **Avatar:** se persiste la URL del proveedor en `avatar_url`; si el sistema de avatares actual solo acepta presets SVG, el render usa `avatar_url` remota con fallback al preset/inicial. CSP desktop: `img-src` ya permite `https:`.

**Impacto en persistencia/rendimiento:** sin tablas nuevas; solo cambia una función de trigger. Sin impacto en render de tablero. Un viaje extra al navegador solo durante login.

## Risks / Trade-offs

- [Deep link no registrado en Linux AppImage/dev] → Registrar en runtime (`register`) en dev y documentar; fallback loopback si falla en validación manual.
- [Account takeover por auto-linking con email no verificado] → Solo proveedores con email verificado; spec exige no vincular con email no verificado; verificar ajuste de Supabase.
- [Handle de proveedor con caracteres inválidos o demasiado largo rompe el INSERT] → Sanitizar/truncar en el trigger; prueba SQL con casos límite.
- [Redirect URLs mal configuradas bloquean el login en producción] → Checklist en tasks y prueba manual por plataforma.
- [Usuario sin email público en GitHub] → El trigger tolera email NULL usando `user_name`.

## Migration Plan

1. Aplicar migración SQL (reversible: restaurar versión previa de `handle_new_user`).
2. Configurar OAuth Apps y secretos en el dashboard de Supabase y entorno local.
3. Desplegar web, luego publicar builds desktop/mobile. Los botones nuevos no afectan a sesiones existentes. Rollback: ocultar botones (feature flag por proveedor vía env) y revertir migración.

## Assumptions

- Alcance: web + desktop + mobile; proveedores Google y GitHub; esquema de deep link `tricki://`.
- Se acepta usar el avatar del proveedor como avatar inicial.
