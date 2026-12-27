import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api/http'
import { useSessionStore } from '../auth/sessionStore'
import { CLAVE_PERFIL } from './clavePerfil'

/** Respuesta de `GET /auth/me`. */
export interface Perfil {
  id: string
  email: string
  fullName: string
  role: string
  /** Nombre legible del rol: es el cargo que se muestra. */
  roleName: string
  roleDescription: string
}

/** El perfil de quien tiene la sesión. `perfil` falta mientras carga o si no se pudo leer. */
export function usePerfil() {
  const userId = useSessionStore((s) => s.user?.id)
  const consulta = useQuery({
    queryKey: [...CLAVE_PERFIL, userId],
    queryFn: () => apiFetch<Perfil>('/auth/me'),
    enabled: userId !== undefined,
  })
  // Una respuesta que no es del usuario de la sesión no se muestra.
  const perfil = consulta.data?.id === userId ? consulta.data : undefined
  return {
    perfil,
    cargando: consulta.isFetching && !perfil,
    reintentar: () => void consulta.refetch(),
  }
}
