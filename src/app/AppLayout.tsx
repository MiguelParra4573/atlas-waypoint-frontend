import { NavLink, Outlet, useNavigate } from 'react-router'
import { logout } from '../features/auth/authService'
import { useSessionStore } from '../features/auth/sessionStore'

export function AppLayout() {
  const user = useSessionStore((s) => s.user)
  const navigate = useNavigate()

  async function cerrarSesion() {
    await logout()
    void navigate('/login', { replace: true })
  }

  return (
    <div className="layout">
      <header className="layout__header">
        <strong>Atlas Waypoint</strong>
        <nav aria-label="Principal">
          <NavLink to="/flota">Flota</NavLink>
          <NavLink to="/alertas">Alertas</NavLink>
        </nav>
        <span className="layout__user">{user?.role}</span>
        <button type="button" onClick={() => void cerrarSesion()}>
          Cerrar sesión
        </button>
      </header>
      <main className="layout__content">
        <Outlet />
      </main>
    </div>
  )
}
