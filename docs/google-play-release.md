# Publicar en Google Play

El workflow **Mobile Android** (`.github/workflows/mobile-android.yml`) compila la app firmada:

| Cómo se lanza | Resultado |
|---|---|
| Manual, `preview` | `.apk` para instalar en un teléfono |
| Manual, `production` | `.aab` para Google Play |
| Manual, `production` + `submit` | `.aab` publicado en prueba interna y prueba cerrada |
| Tag `vX.Y.Z` | `.aab` publicado en prueba interna y prueba cerrada |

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

## Subida automática

Sin el secret `GOOGLE_SERVICE_ACCOUNT_KEY`, un tag genera el `.aab` pero no lo sube.

1. Crea la app en Play Console con el paquete `com.maosuarez.ultimate`. El paquete no se puede cambiar después de publicar.
2. En Google Cloud, crea una cuenta de servicio con una clave JSON y habilita **Google Play Android Developer API** ([guía con capturas](https://expo.fyi/creating-google-service-account)).
3. En Play Console → Usuarios y permisos, invita el correo de la cuenta de servicio, solo para esta app, con: ver información de la app, editar y eliminar apps en borrador, publicar en segmentos de prueba y gestionar los segmentos de prueba.
4. Guarda la clave JSON y borra el archivo:
   ```bash
   gh secret set GOOGLE_SERVICE_ACCOUNT_KEY < clave.json
   ```

Cada subida se publica sola, sin pasar por Play Console: primero en prueba interna y luego, con el mismo `versionCode`, en las pistas de prueba cerrada que ya tengan alguna versión (`apps/mobile/scripts/publish-closed-testing.mjs`). Google puede revisar la de prueba cerrada antes de entregarla. Producción nunca se toca.

Si Google Play rechaza la publicación, el paso falla y su registro muestra el motivo. Mientras la app siga en borrador en Play Console, solo acepta versiones en borrador: hay que completar allí la configuración de la app.

## Antes de producción

- [ ] Probar el APK en un teléfono: botón atrás, teclado, inicio de sesión con Google y GitHub, partida online, partida rápida en línea entre dos teléfonos y partida contra cada bot (Strategist debe jugar sin trabar la pantalla).
- [x] Política de privacidad: `/privacy` en la web.
- [x] Borrado de cuenta: Ajustes en la app y `/delete-account` en la web.
- [ ] Borrar una cuenta de prueba real desde el teléfono y desde la web.
- [ ] Ficha: descripción, icono de 512×512, imagen de 1024×500 y capturas.
- [ ] Formularios de seguridad de datos, clasificación de contenido y público objetivo.
- [ ] Prueba cerrada, si Play Console la exige para tu cuenta.
