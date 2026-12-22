# CLAUDE.md

Guía para Claude Code en este repositorio.

## Qué es

Frontend de la torre de control de flota (proyecto de portafolio). Repo separado del backend: [atlas-waypoint-backend](https://github.com/MiguelParra4573/atlas-waypoint-backend), donde vive el simulador. El plan, los ADR y los procesos de negocio están centralizados en [`../docs/`](<../docs/INDICE.md>), raíz del workspace; la infraestructura local, en `../platform/`.

Stack: Vite + React 19 + TypeScript. Tests con Vitest y Testing Library, lint con oxlint.

## Comandos

```bash
npm install                  # instala y activa los hooks de git (script prepare)
npm run dev
npm run format               # formatea con Prettier
npm run format:check && npm run lint && npm run typecheck && npm run test:coverage && npm run build
```

La última línea es, en orden, lo mismo que corre CI. Las convenciones de código y los gates que
rompen el build están en [convenciones.md](convenciones.md); el por qué de cada elección, en
`../docs/adr/0004-harness-de-calidad.md`, raíz del workspace, que aplica a los dos repos.

## Decisiones previstas (Fase 5 del plan)

- Mapa con Leaflet o MapLibre; marcadores que se mueven y color por estado.
- Tiempo real por SSE con `@microsoft/fetch-event-source` (permite header `Authorization`) y reconexión automática.
- TanStack Query para REST y Zustand para el estado del stream.
- Access token en memoria; refresh por cookie `httpOnly`. Rutas protegidas por rol (ADMIN, DESPACHADOR, SUPERVISOR).

## Flujo de trabajo

- GitFlow: cada ficha de proceso va en su rama `feature/<alcance>-<slug>` desde `develop` y vuelve
  por PR con CI verde; nunca un commit directo a `main` ni a `develop`. Cada fase cierra con
  `release/0.N.0` hacia `main` y tag `v0.N.0`. Detalle en `../docs/arquitectura.md` § Flujo de
  trabajo con Git (documentación local del workspace).
- Commits convencionales y atómicos: un cambio lógico por commit, que pasa lint, typecheck, test y
  build por sí solo. Los PR se funden con merge commit, no con squash.
- El contrato con el backend (endpoints, eventos SSE) lo define la API del repo backend (OpenAPI).
