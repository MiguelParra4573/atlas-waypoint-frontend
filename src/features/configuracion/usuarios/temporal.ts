import type { UsuarioConTemporal } from '../acceso/accesoApi'

export interface Temporal {
  email: string
  clave: string
  vence: string | null
}

export function temporalDe({ user, temporaryPassword }: UsuarioConTemporal): Temporal | null {
  return temporaryPassword
    ? { email: user.email, clave: temporaryPassword, vence: user.temporaryPasswordExpiresAt }
    : null
}
