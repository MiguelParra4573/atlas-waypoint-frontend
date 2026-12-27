import { apiFetch, conLimite, type ApiRequestInit } from '../../../shared/api/http'
import { listarTodas, type OpcionesDeCarga } from '../listarTodas'

export interface Usuario {
  id: string
  email: string
  fullName: string
  role: string
  active: boolean
  createdAt: string | null
  phone: string | null
  jobTitle: string | null
  lastLoginAt: string | null
  mustChangePassword: boolean
  temporaryPasswordExpiresAt: string | null
}

/** Lo de la lista más la cédula, que solo viaja al consultar o editar un usuario. */
export interface UsuarioDetalle extends Usuario {
  document: string | null
}

/**
 * Con tope de tiempo: las ventanas de usuarios no dejan cerrar mientras esperan, así que una
 * petición colgada no puede quedarse para siempre.
 */
const conPlazo = <T>(path: string, init: ApiRequestInit = {}) =>
  conLimite((signal) => apiFetch<T>(path, { ...init, signal })).catch((e: unknown) => {
    if ((e as { name?: unknown } | null)?.name !== 'TimeoutError') throw e
    throw new Error(
      'El servidor tardó demasiado. Comprueba si el cambio se aplicó antes de repetirlo.',
      { cause: e },
    )
  })

/** Una sesión vigente. La IP y el navegador faltan en las abiertas antes de registrarlos. */
export interface Sesion {
  id: string
  startedAt: string
  lastActivityAt: string
  expiresAt: string
  ip: string | null
  userAgent: string | null
}

/** Cuerpo de crear y editar. Lo que no se registra viaja como `null`. */
export interface DatosUsuario {
  email: string
  fullName: string
  role: string
  phone: string | null
  jobTitle: string | null
  document: string | null
}

/** Respuesta de crear y reactivar: la contraseña temporal sale una sola vez. */
export interface UsuarioConTemporal {
  user: Usuario
  temporaryPassword: string | null
}

export interface Rol {
  code: string
  name: string
  description: string
  permissions: string[]
}

export interface Permiso {
  code: string
  description: string
}

interface Pagina<T> {
  items: T[]
  total: number
}

export interface ConsultaUsuarios {
  role?: string
  active?: boolean
  q?: string
  page: number
  size: number
}

/** Una página filtrada en el servidor por rol, estado y texto (correo o nombre). */
export function consultarUsuarios({ role, active, q, page, size }: ConsultaUsuarios) {
  const params = new URLSearchParams({ page: String(page), size: String(size) })
  if (role) params.set('role', role)
  if (active !== undefined) params.set('active', String(active))
  if (q?.trim()) params.set('q', q.trim())
  return apiFetch<Pagina<Usuario>>(`/users?${params}`)
}

export async function listarRoles(opciones?: OpcionesDeCarga): Promise<Pagina<Rol>> {
  const items = await listarTodas<Rol>('/roles', opciones)
  return { items, total: items.length }
}
export const listarPermisos = () => apiFetch<Permiso[]>('/permissions')

export const crearUsuario = (cuerpo: DatosUsuario) =>
  conPlazo<UsuarioConTemporal>('/users', { method: 'POST', json: cuerpo })

export const consultarUsuario = (id: string) => conPlazo<UsuarioDetalle>(`/users/${id}`)

/** Reemplaza todos los datos: hay que enviar también los que no cambiaron. */
export const editarUsuario = (id: string, cuerpo: DatosUsuario) =>
  conPlazo<UsuarioDetalle>(`/users/${id}`, { method: 'PUT', json: cuerpo })

export const desactivarUsuario = (id: string) =>
  conPlazo<Usuario>(`/users/${id}/deactivate`, { method: 'POST' })

/** Genera una temporal, que sale una sola vez, y cierra las sesiones del usuario. */
export const restablecerContrasena = (id: string) =>
  conPlazo<UsuarioConTemporal>(`/users/${id}/reset-password`, { method: 'POST' })

/** La más reciente primero. */
export const listarSesiones = (id: string) => conPlazo<Sesion[]>(`/users/${id}/sessions`)

export const cerrarSesionDeUsuario = (id: string, sesionId: string) =>
  conPlazo<void>(`/users/${id}/sessions/${sesionId}`, { method: 'DELETE' })

export const cerrarSesionesDeUsuario = (id: string) =>
  conPlazo<void>(`/users/${id}/sessions`, { method: 'DELETE' })

/** Con `newPassword` el backend genera una temporal nueva y la devuelve una vez. */
export const reactivarUsuario = (id: string) =>
  conPlazo<UsuarioConTemporal>(`/users/${id}/reactivate?newPassword=true`, { method: 'POST' })

export const crearRol = (cuerpo: Rol) => apiFetch<Rol>('/roles', { method: 'POST', json: cuerpo })

export const editarRol = (code: string, cuerpo: Omit<Rol, 'code'>) =>
  apiFetch<Rol>(`/roles/${encodeURIComponent(code)}`, { method: 'PUT', json: cuerpo })

export const borrarRol = (code: string) =>
  apiFetch<void>(`/roles/${encodeURIComponent(code)}`, { method: 'DELETE' })

/** Roles que trae la migración inicial: el backend no marca "de sistema", se infiere por código. */
export const ROLES_DE_SISTEMA: readonly string[] = ['ADMIN', 'DESPACHADOR', 'SUPERVISOR']

export const esRolDeSistema = (code: string) => ROLES_DE_SISTEMA.includes(code)

/** El nombre del rol según el catálogo que ya se cargó; si no está ahí, su código. */
export const nombreRol = (roles: readonly Rol[], code: string) =>
  roles.find((r) => r.code === code)?.name ?? code
