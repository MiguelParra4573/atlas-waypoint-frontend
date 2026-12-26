import { Navigate } from 'react-router'
import { Forbidden } from '../auth/RequirePermission'
import { useSessionStore } from '../auth/sessionStore'
import { gruposPermitidos } from './secciones'

/** Redirige `/configuracion` a la primera pantalla que el usuario puede abrir. */
export function ConfiguracionInicio() {
  const permisos = useSessionStore((s) => s.user?.permissions ?? [])
  const primera = gruposPermitidos(permisos)[0]?.secciones[0]
  return primera ? <Navigate to={primera.ruta} replace /> : <Forbidden />
}
