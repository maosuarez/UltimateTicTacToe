# Auditoría de la aplicación: 24 de diciembre de 2026

Revisión de las tres apps (escritorio, web y móvil), los paquetes compartidos, Rust, la base de datos de producción (solo lectura), el broker, las dependencias y CI, sobre la versión 0.10.1.

Estados: **Corregido** (en la rama `security-and-quality-hardening`, con prueba), **Aplicado** (activo en la base de datos de producción desde el 24 de diciembre de 2026), **Pendiente**, **Aceptado**.

## 1. Seguridad

Las filas marcadas como «Aplicado» se cerraron con la migración `20261224220233_server_hardening.sql`.

| # | Gravedad | Hallazgo | Estado |
|---|---|---|---|
| S1 | Crítica | Cualquiera, sin cuenta, podía crear, cambiar o borrar cualquier sala, y ver las privadas. | Aplicado |
| S2 | Crítica | Un usuario podía escribir su propio `rating` y falsear el ranking. | Aplicado |
| S3 | Alta | `claim_online_abandonment` daba la victoria al instante, sin comprobar que el rival se había ido. | Aplicado |
| S4 | Alta | `start_online_match` metía a otra cuenta en una partida con puntos, con reloj de un segundo y nombres inventados. | Aplicado |
| S5 | Alta | El servidor no comprobaba el tablero obligatorio ni los tableros ya decididos. | Aplicado |
| S6 | Media | Se podía guardar una partida contra la máquina con otra cuenta como rival y darle una derrota. | Aplicado |
| S7 | Alta | `/api/mqtt-config` entregaba a cualquiera la contraseña compartida del broker. | Cerrado: usuario borrado del broker, endpoint y respaldo retirados del código |
| S8 | Media | El rival podía enviar una «rendición» que lo declaraba ganador en la pantalla del otro. | Corregido |
| S9 | Media | La web no enviaba cabeceras de seguridad. | Corregido |
| S10 | Media | Permisos de más en las tablas, formato de nombre sin validar, «Ana» y «ana» como cuentas distintas, amistades duplicadas. | Aplicado |
| S11 | Media | El límite de 5 intentos de acceso por nombre se saltaba con peticiones en paralelo. | Aplicado |
| S12 | Media | La tabla `relay_packages`, de otro proyecto, se había creado en esta base por error y admitía escrituras sin cuenta. | Aplicado: borrada con `20261225034147_drop_relay_packages.sql` |
| S13 | Baja | Ajustes de contraseñas en el panel de Supabase. | En curso |

Dependencias de JavaScript: de 59 avisos (3 críticos, 21 altos) a 14, ninguno crítico. Los que quedan dependen de versiones mayores de otros paquetes.

En Rust no apareció ningún problema serio: las rutas, los permisos de Tauri y la CSP están bien. Falta pasar `cargo audit`.

## 2. Brechas de dominio

| Hallazgo | Estado |
|---|---|
| Una partida en la que alguien nunca jugó contaba en su historial y en sus puntos. | Aplicado |
| Si la reclamación de abandono fallaba, no se reintentaba. | Corregido |
| En escritorio, el sonido de victoria que pide la especificación nunca sonaba. | Corregido |
| Inicio mostraba las partidas abandonadas como derrota. | Corregido |
| El repositorio no podía reconstruir la base de datos desde cero. | Corregido |
| La especificación describía un reloj en pausa de 60 segundos y una interfaz de transporte que no existían. | Corregido en el cambio de OpenSpec |
| Con red lenta, una respuesta rápida llegaba al servidor antes que la jugada anterior y se perdían las siguientes. | Corregido |
| Un invitado de Android no podía jugar en línea. | Corregido |

## 3. Código

| Hallazgo | Estado |
|---|---|
| Capa de transporte sin uso, pantalla «en construcción», índices y exportaciones muertas. | Corregido |
| Lógica de abandono y tres utilidades copiadas entre las apps. | Corregido: están en `game-core` |
| `App.tsx` de escritorio, 654 líneas. | Mejorado: 444 |
| Ajustes de escritorio y web, más de 520 líneas cada uno. | Corregido: un archivo por sección |
| CI sin pruebas de SQL ni clippy, y sin versiones fijas de dependencias. | Corregido |
| Quince archivos `.tsx` pasan de 150 líneas: `DeveloperAgentsPage` 479, `App` 444, `LoginPage` 386, `ViewLogin` 340, `LobbyPage` 257 y otros. | Pendiente |
| `useOnlineGame` (unas 600 líneas) y `supabase.service.ts` (más de 1.300) están casi copiados en las tres apps. | Pendiente |

## 4. Plan

1. **Ahora:** publicar las apps. La migración ya está aplicada y está hecha para funcionar con las versiones instaladas.
2. **Esta semana:** ajustar las contraseñas en el panel de Supabase. El acceso compartido al broker ya se retiró.
3. **Próxima versión:** pruebas con las apps instaladas y `cargo audit` en CI.
4. **Después:** llevar a `game-core` el protocolo de `useOnlineGame`, dividir `supabase.service.ts` por dominio y las pantallas largas, y configurar ESLint.

## 5. Riesgos aceptados

Los riesgos aceptados y los que siguen abiertos se siguen en privado, no en este repositorio público.

## 6. Cómo comprobarlo

```bash
pnpm test && pnpm check:boundaries
bash scripts/test-sql.sh          # necesita Docker
cargo clippy --manifest-path apps/desktop/src-tauri/Cargo.toml --all-targets
```
