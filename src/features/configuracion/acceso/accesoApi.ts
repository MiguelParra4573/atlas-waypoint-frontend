import { apiFetch } from '../../../shared/api/http'

export interface Usuario {
  id: string
  email: string
  fullName: string
  role: string
  active: boolean
  createdAt: string | null
}

/** Respuesta de crear y reactivar: la contraseña temporal sale una sola vez. */
export interface UsuarioConTemporal {
  user: Usuario
  temporaryPassword: string | null
}

export interface Rol {
  code: string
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

/** El backend recorta el tamaño de página a 200. */
const TODOS = '?page=0&size=200'

export const TAMANO_PAGINA_USUARIOS = 25

export interface ConsultaUsuarios {
  role?: string
  active?: boolean
  q?: string
  page: number
}

/** Una página filtrada en el servidor por rol, estado y texto (correo o nombre). */
export function consultarUsuarios({ role, active, q, page }: ConsultaUsuarios) {
  const params = new URLSearchParams({ page: String(page), size: String(TAMANO_PAGINA_USUARIOS) })
  if (role) params.set('role', role)
  if (active !== undefined) params.set('active', String(active))
  if (q?.trim()) params.set('q', q.trim())
  return apiFetch<Pagina<Usuario>>(`/users?${params}`)
}

export const listarRoles = () => apiFetch<Pagina<Rol>>(`/roles${TODOS}`)
export const listarPermisos = () => apiFetch<Permiso[]>('/permissions')

export const crearUsuario = (cuerpo: { email: string; fullName: string; role: string }) =>
  apiFetch<UsuarioConTemporal>('/users', { method: 'POST', json: cuerpo })

export const cambiarRolUsuario = (id: string, role: string) =>
  apiFetch<Usuario>(`/users/${id}/role`, { method: 'PUT', json: { role } })

export const desactivarUsuario = (id: string) =>
  apiFetch<Usuario>(`/users/${id}/deactivate`, { method: 'POST' })

/** Con `newPassword` el backend genera una temporal nueva y la devuelve una vez. */
export const reactivarUsuario = (id: string) =>
  apiFetch<UsuarioConTemporal>(`/users/${id}/reactivate?newPassword=true`, { method: 'POST' })

export const crearRol = (cuerpo: Rol) => apiFetch<Rol>('/roles', { method: 'POST', json: cuerpo })

export const editarRol = (code: string, cuerpo: { description: string; permissions: string[] }) =>
  apiFetch<Rol>(`/roles/${encodeURIComponent(code)}`, { method: 'PUT', json: cuerpo })

export const borrarRol = (code: string) =>
  apiFetch<void>(`/roles/${encodeURIComponent(code)}`, { method: 'DELETE' })

/** Roles que trae la migración inicial: el backend no marca "de sistema", se infiere por código. */
export const ROLES_DE_SISTEMA: readonly string[] = ['ADMIN', 'DESPACHADOR', 'SUPERVISOR']

const NOMBRES: Record<string, string> = {
  ADMIN: 'Administrador',
  DESPACHADOR: 'Despachador',
  SUPERVISOR: 'Supervisor',
}

export const esRolDeSistema = (code: string) => ROLES_DE_SISTEMA.includes(code)
/** Nombre en español de un rol de sistema; los personalizados se muestran por su código. */
export const nombreRol = (code: string) => NOMBRES[code] ?? code
