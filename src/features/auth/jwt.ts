import { esPermiso, type Permission } from './permissions'

/** Lo que el frontend lee del access token (claims `sub`, `role` y `permissions`). */
export interface SessionUser {
  id: string
  role: string
  permissions: readonly Permission[]
}

function decodificarBase64Url(segmento: string): string {
  const base64 = segmento.replace(/-/g, '+').replace(/_/g, '/')
  const binario = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))
  return new TextDecoder().decode(Uint8Array.from(binario, (c) => c.charCodeAt(0)))
}

/**
 * Lee el usuario del payload del JWT. No verifica la firma: el backend la valida en cada
 * petición, y esto solo decide qué mostrar. Devuelve `null` si el token no tiene la forma esperada.
 */
export function usuarioDelToken(token: string): SessionUser | null {
  try {
    const payload: unknown = JSON.parse(decodificarBase64Url(token.split('.')[1] ?? ''))
    if (typeof payload !== 'object' || payload === null) return null
    const { sub, role, permissions } = payload as Record<string, unknown>
    if (typeof sub !== 'string' || typeof role !== 'string' || !Array.isArray(permissions)) {
      return null
    }
    return { id: sub, role, permissions: permissions.filter(esPermiso) }
  } catch {
    return null
  }
}
