# AgroControl Móvil — Guías 01 a 15

App Expo 58 + React Native + TypeScript. Adapta ParkFlow360 Mobile al proyecto:
**Cliente → Predio** y **Vehículo → Parcela** (relación 1:N por `predioId`).

Tiene dos zonas, a propósito separadas:

| Zona | Rutas | Dónde viven los datos |
|---|---|---|
| Práctica local | `/predios`, `/parcelas` | Memoria (reducer). Se reinician al cerrar la app |
| Sistema real | `/remoto/...` (exige sesión) | Spring Boot + PostgreSQL; copia de predios en SQLite |

## Qué guía está en qué archivo

| Guía | Archivos |
|---|---|
| 01–02 Componentes, props, estilos | `src/components/`, `src/theme/` |
| 03 Expo Router | `src/app/` (`_layout.tsx`, `[id].tsx`, `+not-found.tsx`) |
| 04 Formularios y validación | `src/domain/validaciones.ts`, `PredioForm.tsx`, `ParcelaForm.tsx` |
| 05–06 CRUD local 1:N | `src/state/agroReducer.ts`, `src/state/AgroContext.tsx` |
| 07 Capas y contratos | `src/domain/reglas.ts`, `src/domain/contratos.ts`, `src/hooks/` |
| 08 HTTP | `src/infra/http/apiClient.ts`, `errores.ts`, `src/app/diagnostico.tsx` |
| 09–10 CRUD REST | `prediosApi.ts`, `parcelasApi.ts`, `adaptadores.ts`, `src/app/remoto/` |
| 11 JWT y SecureStore | `src/state/AuthContext.tsx`, `src/security/sesionStorage.ts`, `src/app/remoto/_layout.tsx` |
| 12 Sin conexión | `src/offline/cache.ts`, `src/app/remoto/offline/` |
| 13 Cámara y galería | `src/app/remoto/incidencias/[id].tsx`, `incidenciasApi.ts` |
| 14 Pruebas | `tests/` (Vitest) |
| 15 APK | `app.json`, `eas.json` |

## Además de las guías

| Pantalla | Archivos |
|---|---|
| Mapa satelital (WebView + Leaflet dentro de la APK; las imágenes sí necesitan internet) | `src/app/remoto/mapa/`, `src/infra/mapa/`, `scripts/empaquetar-leaflet.mjs` |
| Clima, labores, insumos, maquinaria, personal y finanzas | `src/app/remoto/<módulo>/`, `src/infra/http/gestionApi.ts`, `src/domain/gestion.ts`, `src/models/gestion.ts` |
| Diseño: paisaje, barra inferior, tarjetas | `src/components/Paisaje.tsx`, `BarraInferior.tsx`, `ui.tsx`, `src/theme/` |

**Fotos:** el `fetch` de Expo 58 no acepta `{ uri, name, type }` en `FormData`. Se envía un `File` de `expo-file-system` (`incidenciasApi.ts`).

## Verificar

```bash
npm install
npx tsc --noEmit
npx vitest run
npx expo lint
npx expo-doctor
```

## Compilar la APK en la PC (sin EAS)

```bash
npx expo prebuild -p android --clean
cd android
JAVA_HOME=/usr/lib/jvm/java-21-openjdk NODE_ENV=production ./gradlew assembleRelease
# app/build/outputs/apk/release/app-release.apk
adb install -r app/build/outputs/apk/release/app-release.apk
```

La APK abre sin Metro ni Expo Go. Va firmada con la clave de depuración: sirve para la defensa, no para Play Store.
`usesCleartextTraffic` está activado porque el backend de clase usa `http://`; en producción corresponde HTTPS.
En la nube: `eas build -p android --profile preview` (APK) o `production` (AAB).

## Conectar con el backend

- Emulador: `http://10.0.2.2:8080` (valor por defecto).
- Teléfono real: `http://<IP-de-la-PC>:8080`, escrito en el login, con ambos en la misma red.
- Por cable USB, sin abrir el backend a la red: `adb reverse tcp:8080 tcp:8080` y en el login `http://localhost:8080`.
- El backend necesita la migración `V28` (columna `version` de predio y parcela).

Solo el rol ADMINISTRADOR modifica predios y parcelas: la app oculta los botones, pero quien lo impide es Spring Security.

## Límites conocidos

- Sin conexión solo se **editan** predios ya descargados; no hay altas ni borrados offline.
- La sincronización es manual. Un 409 queda pendiente hasta que el usuario lo descarte.
- No hay refresh token: al vencer el JWT se vuelve a iniciar sesión.
