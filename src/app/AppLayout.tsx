import { NavLink, Outlet, useMatch, useNavigate } from 'react-router'
import { logout } from '../features/auth/authService'
import { useSessionStore, useTieneAlgunPermiso } from '../features/auth/sessionStore'
import { PERMISOS_CONFIGURACION } from '../features/configuracion/secciones'
import { Marca } from '../shared/ui/Marca'
import { ConexionEnVivo } from './ConexionEnVivo'
import './layout.css'

export function AppLayout() {
  const user = useSessionStore((s) => s.user)
  const navigate = useNavigate()
  const veConfiguracion = useTieneAlgunPermiso(PERMISOS_CONFIGURACION)
  // El stream solo corre mientras la torre de control está abierta.
  const enTorre = useMatch('/flota') !== null

  async function cerrarSesion() {
    await logout()
    void navigate('/login', { replace: true })
  }

  return (
    <div className="layout">
      <header className="layout__header">
        <Marca />
        <nav className="layout__nav" aria-label="Principal">
          <NavLink to="/flota">Torre de control</NavLink>
          <NavLink to="/alertas">Alertas</NavLink>
          {veConfiguracion && <NavLink to="/configuracion">Configuración</NavLink>}
        </nav>
        <div className="layout__usuario">
          {enTorre && <ConexionEnVivo />}
          <span className="layout__rol">{user?.role}</span>
          <NavLink to="/cambiar-clave" className="layout__enlace-clave">
            Cambiar contraseña
          </NavLink>
          <button
            type="button"
            className="a-icon-btn"
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            onClick={() => void cerrarSesion()}
          >
            <span className="i i-20 i-logout" aria-hidden="true" />
          </button>
        </div>
      </header>
      <main className="layout__content">
        <Outlet />
      </main>
    </div>
  )
}
