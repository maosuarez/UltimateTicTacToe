# Publicar en Google Play

El workflow **Mobile Android** (`.github/workflows/mobile-android.yml`) compila la app firmada:

| Cómo se lanza | Resultado |
|---|---|
| Manual, `preview` | `.apk` para instalar en un teléfono |
| Manual, `production` | `.aab` para Google Play |
| Manual, `production` + `submit` | `.aab` subido como borrador a prueba interna |
| Tag `vX.Y.Z` | `.aab`, sin subirlo |

El archivo queda en *Artifacts* de la ejecución. EAS guarda la clave de firma y aumenta el `versionCode`; la compilación ocurre en GitHub.

## Configuración inicial (una vez)

1. **Clave de firma.** Desde `apps/mobile`, con la cuenta de Expo que tiene acceso a `maosuarezs-team`:
   ```bash
   pnpm dlx eas-cli@28.5.0 login
   pnpm dlx eas-cli@28.5.0 credentials --platform android
   ```
   Crea un keystore para `production` y usa el mismo en `preview`. Descarga una copia y guárdala fuera del repositorio.
2. **`EXPO_TOKEN`.** Créalo en expo.dev → Account settings → Access tokens y guárdalo:
   ```bash
   gh secret set EXPO_TOKEN
   ```
   Los valores de Supabase y de la web salen de los secrets `VITE_*` que ya usa desktop.

## Subida automática (opcional)

1. Crea la app en Play Console con el paquete `com.maosuarez.ultimate`. El paquete no se puede cambiar después de publicar.
2. Crea una cuenta de servicio de Google ([guía de Expo](https://expo.fyi/creating-google-service-account)) y dale acceso a la app en Play Console.
3. Guarda su clave JSON:
   ```bash
   gh secret set GOOGLE_SERVICE_ACCOUNT_KEY < clave.json
   ```

## Antes de producción

- [ ] Probar el APK en un teléfono: botón atrás, teclado, inicio de sesión con Google y GitHub, partida online.
- [x] Política de privacidad: `/privacy` en la web.
- [x] Borrado de cuenta: Ajustes en la app y `/delete-account` en la web.
- [ ] Borrar una cuenta de prueba real desde el teléfono y desde la web.
- [ ] Ficha: descripción, icono de 512×512, imagen de 1024×500 y capturas.
- [ ] Formularios de seguridad de datos, clasificación de contenido y público objetivo.
- [ ] Prueba cerrada, si Play Console la exige para tu cuenta.
