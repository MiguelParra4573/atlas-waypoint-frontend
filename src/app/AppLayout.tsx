import { NavLink, Outlet, useMatch } from 'react-router'
import { useTieneAlgunPermiso } from '../features/auth/sessionStore'
import { PERMISOS_CONFIGURACION } from '../features/configuracion/secciones'
import { MenuUsuario } from '../features/perfil/MenuUsuario'
import { Marca } from '../shared/ui/Marca'
import { ConexionEnVivo } from './ConexionEnVivo'
import './layout.css'

export function AppLayout() {
  const veConfiguracion = useTieneAlgunPermiso(PERMISOS_CONFIGURACION)
  // El stream solo corre mientras la torre de control está abierta.
  const enTorre = useMatch('/flota') !== null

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
          <MenuUsuario />
        </div>
      </header>
      <main className="layout__content">
        <Outlet />
      </main>
    </div>
  )
}
