import { create } from 'zustand'
import { usuarioDelToken, type SessionUser } from './jwt'
import type { Permission } from './permissions'

/**
 * `checking`: todavía se intenta el refresh del arranque; no se sabe si hay sesión.
 * `anonymous`: sin sesión. `authenticated`: hay access token y usuario.
 */
export type SessionStatus = 'checking' | 'anonymous' | 'authenticated'

interface SessionState {
  status: SessionStatus
  /** Solo en memoria: nunca va a localStorage ni a sessionStorage. */
  accessToken: string | null
  user: SessionUser | null
  /** El backend exige cambiar la contraseña antes de usar el resto de la API. */
  mustChangePassword: boolean
  setAccessToken: (token: string, mustChangePassword?: boolean) => void
  exigirCambioDeClave: () => void
  clear: () => void
}

export const useSessionStore = create<SessionState>((set) => ({
  status: 'checking',
  accessToken: null,
  user: null,
  mustChangePassword: false,
  setAccessToken: (token, mustChangePassword = false) => {
    const user = usuarioDelToken(token)
    if (user) set({ status: 'authenticated', accessToken: token, user, mustChangePassword })
    else set({ status: 'anonymous', accessToken: null, user: null, mustChangePassword: false })
  },
  exigirCambioDeClave: () => set({ mustChangePassword: true }),
  clear: () =>
    set({ status: 'anonymous', accessToken: null, user: null, mustChangePassword: false }),
}))

/** Consulta puntual (fuera de React). En componentes, mejor {@link useTienePermiso}. */
export function tienePermiso(permiso: Permission): boolean {
  return useSessionStore.getState().user?.permissions.includes(permiso) ?? false
}

/** Igual que {@link tienePermiso} pero reactivo: el componente se actualiza si cambia la sesión. */
export function useTienePermiso(permiso: Permission): boolean {
  return useSessionStore((s) => s.user?.permissions.includes(permiso) ?? false)
}

/** Reactivo: `true` si la sesión tiene al menos uno de los permisos (p. ej. para mostrar un enlace). */
export function useTieneAlgunPermiso(permisos: readonly Permission[]): boolean {
  return useSessionStore((s) => permisos.some((p) => s.user?.permissions.includes(p) ?? false))
}
