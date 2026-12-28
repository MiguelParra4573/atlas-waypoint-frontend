import type { Usuario, UsuarioConTemporal } from '../acceso/accesoApi'

export function temporalVencida(u: Usuario): boolean {
  return (
    u.active &&
    u.mustChangePassword &&
    u.temporaryPasswordExpiresAt !== null &&
    Date.parse(u.temporaryPasswordExpiresAt) <= Date.now()
  )
}

export interface Temporal {
  usuarioId: string
  email: string
  clave: string
  vence: string | null
}

/**
 * Los avisos pendientes con la contraseña recién generada, la más nueva primero. De cada usuario
 * queda solo la última: la anterior ya no sirve.
 */
export function conTemporal(
  avisos: Temporal[],
  { user, temporaryPassword }: UsuarioConTemporal,
): Temporal[] {
  if (!temporaryPassword) return avisos
  const nuevo = {
    usuarioId: user.id,
    email: user.email,
    clave: temporaryPassword,
    vence: user.temporaryPasswordExpiresAt,
  }
  return [nuevo, ...avisos.filter((a) => a.usuarioId !== user.id)]
}
