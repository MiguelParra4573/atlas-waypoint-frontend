# Atlas Waypoint — Frontend

Torre de control de flota: mapa en vivo, panel de vehículos, alertas, KPIs del día y configuración de la operación. Consume la API y el stream SSE del backend; la flota es simulada. Proyecto de portafolio.

Backend, simulador y despliegue: [atlas-waypoint-backend](https://github.com/MiguelParra4573/atlas-waypoint-backend).

Demo pública: próximamente.

## Capturas

<!-- Pendiente: capturas de la torre, las alertas, la ficha de vehículo y la configuración. -->

## Stack

- **React 19 + TypeScript + Vite:** SPA con tipado estricto.
- **TanStack Query:** caché y estado del servidor; los eventos del stream actualizan la caché.
- **Zustand:** estado de sesión y de la flota en vivo.
- **Leaflet (react-leaflet):** mapa con posiciones, geocercas y recorrido.
- **SSE con `@microsoft/fetch-event-source`:** el `EventSource` nativo no permite la cabecera `Authorization`; esta librería usa `fetch` y reconecta.
- **React Router 7** para las rutas protegidas por permiso.

## Pantallas

- **Torre:** mapa de la flota en vivo, panel de vehículos y KPIs del día.
- **Alertas:** alertas activas y su historial.
- **Ficha de vehículo:** datos y recorrido en el mapa.
- **Configuración**, con secciones según permisos:
  - Acceso: usuarios, roles y permisos, auditoría.
  - Flota: vehículos, conductores, tipos de vehículo, dispositivos GPS.
  - Zonas: geocercas, puntos de entrega, centros de distribución.
  - Operación: entregas, plantillas de ventana, reglas de alerta.
- Cambio de contraseña obligatorio en el primer acceso.

## Decisiones

- **Token en memoria, refresh en cookie `httpOnly`:** el token de acceso nunca va a `localStorage` ni a `sessionStorage`; al recargar la página se recupera con el refresh. Reduce lo que un XSS podría robar.
- **Validación espejo del backend:** placa, cédula, IMEI, coordenadas y demás formatos se validan en el formulario y otra vez en el backend, que es la barrera real. El costo es mantener las reglas coherentes en dos sitios.
- **Horas en zona de Quito:** las fechas se muestran siempre en `America/Guayaquil`, no en la del navegador, para que todos vean la misma hora que usa el backend en el día operativo de los KPIs.
- **Manejo de 429:** el cliente HTTP lee `Retry-After` de las respuestas con límite de peticiones y lo muestra al usuario en lugar de reintentar a ciegas.

## Calidad

- oxlint sin tolerar warnings, Prettier (también sobre Markdown) y `tsc` estricto, todo en CI.
- Vitest + Testing Library con cobertura (`@vitest/coverage-v8`): más de 300 pruebas.

## Cómo correrlo

Requisitos: Node 22 y un backend en marcha (ver su README).

```bash
npm install
cp .env.example .env   # VITE_API_URL del backend (por defecto http://localhost:8080)
npm run dev            # http://localhost:15373
```

| Comando | Qué hace |
| --- | --- |
| `npm test` | Tests (Vitest + Testing Library) |
| `npm run test:coverage` | Tests y reporte de cobertura en `coverage/` |
| `npm run lint` | Lint (oxlint, sin tolerar warnings) |
| `npm run format:check` | Verifica el formato (lo corre CI) |
| `npm run typecheck` | Tipado estricto |
| `npm run build` | Typecheck y build de producción |

Despliegue con Docker Compose y Caddy: `deploy/README.md` del repo del backend. Convenciones de código: [convenciones.md](convenciones.md).

Tras clonar, `npm install` activa los hooks de git. Commits convencionales (`feat:`, `fix:`, `chore:`...), validados por `.githooks/commit-msg`.
