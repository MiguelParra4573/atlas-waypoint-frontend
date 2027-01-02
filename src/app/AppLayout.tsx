import { NavLink, Outlet, useMatch } from 'react-router'
import { MenuUsuario } from '../features/perfil/MenuUsuario'
import '../shared/ui/iconosNavegacion.css'
import { Marca } from '../shared/ui/Marca'
import { ConexionEnVivo } from './ConexionEnVivo'
import './layout.css'

/**
 * Marco de la operación: cabecera, riel lateral con sus pantallas y el perfil al pie. En
 * pantallas estrechas el riel pasa a barra inferior (`layout.css`).
 */
export function AppLayout() {
  // El stream solo corre mientras la torre de control está abierta.
  const enTorre = useMatch('/flota') !== null

  return (
    <div className="layout">
      <header className="layout__header">
        <Marca />
        {enTorre && <ConexionEnVivo />}
      </header>
      <div className="layout__riel">
        <nav className="layout__nav" aria-label="Principal">
          {/* En 72 px cabe «Torre»; el nombre completo queda en el nombre accesible. */}
          <NavLink to="/flota" aria-label="Torre de control" title="Torre de control">
            <span className="i i-24 i-map" aria-hidden="true" />
            <span>Torre</span>
          </NavLink>
          <NavLink to="/alertas">
            <span className="i i-24 i-bell" aria-hidden="true" />
            <span>Alertas</span>
          </NavLink>
          <NavLink to="/jornadas">
            <span className="i i-24 i-calendar-days" aria-hidden="true" />
            <span>Jornadas</span>
          </NavLink>
        </nav>
        <div className="layout__perfil">
          <MenuUsuario compacto />
        </div>
      </div>
      <main className="layout__content">
        <Outlet />
      </main>
    </div>
  )
}
