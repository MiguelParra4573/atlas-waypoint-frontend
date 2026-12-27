import { Fragment } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useSessionStore } from './sessionStore'

/** Deja pasar solo con sesión; mientras se intenta el refresh del arranque no decide todavía. */
export function RequireAuth() {
  const status = useSessionStore((s) => s.status)
  const usuario = useSessionStore((s) => s.user?.id)
  const mustChangePassword = useSessionStore((s) => s.mustChangePassword)
  const location = useLocation()

  if (status === 'checking') return <p role="status">Cargando sesión…</p>
  if (status === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  if (mustChangePassword) return <Navigate to="/cambiar-clave" replace />
  // Si la sesión pasa a otra persona (entró en otra pestaña), las páginas se montan de cero: la
  // caché ya se vacía aparte, pero los formularios y modales guardan su propio estado.
  return (
    <Fragment key={usuario}>
      <Outlet />
    </Fragment>
  )
}
