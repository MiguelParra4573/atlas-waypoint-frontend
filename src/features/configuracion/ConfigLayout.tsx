import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { logout } from '../auth/authService'
import { Forbidden } from '../auth/RequirePermission'
import { useSessionStore } from '../auth/sessionStore'
import { Marca } from '../../shared/ui/Marca'
import { ToastProvider } from '../../shared/ui/Toast'
import { SeccionContext } from './seccionActual'
import { gruposPermitidos, SECCIONES_CONFIGURACION } from './secciones'
import './configuracion.css'

/** Redirige `/configuracion` a la primera pantalla que el usuario puede abrir. */
export function ConfiguracionInicio() {
  const permisos = useSessionStore((s) => s.user?.permissions ?? [])
  const primera = gruposPermitidos(permisos)[0]?.secciones[0]
  return primera ? <Navigate to={primera.ruta} replace /> : <Forbidden />
}

export function ConfigLayout() {
  const user = useSessionStore((s) => s.user)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const grupos = gruposPermitidos(user?.permissions ?? [])

  if (grupos.length === 0) return <Forbidden />

  const actual = SECCIONES_CONFIGURACION.find((s) =>
    pathname.startsWith(`/configuracion/${s.ruta}`),
  )
  const grupoActual = grupos.find((g) => g.secciones.some((s) => s === actual))

  async function cerrarSesion() {
    await logout()
    void navigate('/login', { replace: true })
  }

  return (
    <ToastProvider>
      <div className="cfg">
        <header className="cfg__cab">
          <Marca />
          <span className="cfg__etiqueta">Configuración</span>
          <NavLink to="/flota" className="cfg__volver">
            <span className="i i-20 i-left" aria-hidden="true" />
            Volver a la operación
          </NavLink>
          <div className="cfg__usuario">
            <span className="cfg__rol">{user?.role}</span>
            <NavLink to="/cambiar-clave" className="cfg__volver">
              Cambiar contraseña
            </NavLink>
            <button
              type="button"
              className="a-icon-btn cfg__salir"
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              onClick={() => void cerrarSesion()}
            >
              <span className="i i-20 i-logout" aria-hidden="true" />
            </button>
          </div>
        </header>
        <nav className="cfg__menu" aria-label="Configuración">
          <h2 className="a-h2 cfg__menu-titulo">Configuración</h2>
          <p className="cfg__menu-sub">Parámetros de la operación</p>
          {grupos.map((g) => (
            <div key={g.etiqueta} role="group" aria-label={g.etiqueta}>
              <p className="cfg__grupo" aria-hidden="true">
                {g.etiqueta}
              </p>
              {g.secciones.map((s) => (
                <NavLink key={s.ruta} to={s.ruta} className="cfg__item">
                  {s.etiqueta}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <main className="cfg__contenido">
          <SeccionContext
            value={
              actual && grupoActual
                ? {
                    etiqueta: actual.etiqueta,
                    grupo: grupoActual.etiqueta,
                    permiso: actual.permiso,
                  }
                : null
            }
          >
            <Outlet />
          </SeccionContext>
        </main>
      </div>
    </ToastProvider>
  )
}
