import { vi } from 'vitest'

/** Arma un JWT sin firma válida: el frontend solo lee el payload. */
export function jwtDePrueba(permissions: string[], role = 'DESPACHADOR', sub = '7'): string {
  const parte = (objeto: object) =>
    btoa(JSON.stringify(objeto)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `${parte({ alg: 'HS256' })}.${parte({ sub, role, permissions })}.firma`
}

export function respuestaJson(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
  })
}

export function sesionDePrueba(permissions: string[]) {
  return { accessToken: jwtDePrueba(permissions), expiresAt: '2026-12-21T12:00:00Z' }
}

export const fetchMock = vi.fn<typeof fetch>()
