import { Navigate, Outlet, useLocation } from 'react-router'
import { useSessionStore } from './sessionStore'

/** Deja pasar solo con sesión; mientras se intenta el refresh del arranque no decide todavía. */
export function RequireAuth() {
  const status = useSessionStore((s) => s.status)
  const mustChangePassword = useSessionStore((s) => s.mustChangePassword)
  const location = useLocation()

  if (status === 'checking') return <p role="status">Cargando sesión…</p>
  if (status === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  if (mustChangePassword) return <Navigate to="/cambiar-clave" replace />
  return <Outlet />
}
