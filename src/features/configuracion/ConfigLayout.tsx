import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { Forbidden } from '../auth/RequirePermission'
import { useSessionStore } from '../auth/sessionStore'
import { MenuUsuario } from '../perfil/MenuUsuario'
import { Marca } from '../../shared/ui/Marca'
import { ToastProvider } from '../../shared/ui/Toast'
import { SeccionContext } from './seccionActual'
import { gruposPermitidos, SECCIONES_CONFIGURACION } from './secciones'
import './configuracion.css'

/** El mismo corte que `configuracion.css`: por debajo, el menú lateral es un panel que se abre. */
const PANTALLA_ESTRECHA = '(max-width: 900px)'

export function ConfigLayout() {
  const user = useSessionStore((s) => s.user)
  const { pathname } = useLocation()
  const grupos = gruposPermitidos(user?.permissions ?? [])
  const [menuAbierto, setMenuAbierto] = useState(false)
  const botonSecciones = useRef<HTMLButtonElement>(null)
  const botonCerrar = useRef<HTMLButtonElement>(null)

  // También al navegar sin pasar por el menú (atrás y adelante del navegador).
  const [rutaVista, setRutaVista] = useState(pathname)
  if (rutaVista !== pathname) {
    setRutaVista(pathname)
    setMenuAbierto(false)
  }

  useEffect(() => {
    if (!menuAbierto) return
    const boton = botonSecciones.current
    botonCerrar.current?.focus()
    function alTeclear(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuAbierto(false)
    }
    // Al ensanchar la ventana el panel deja de existir: el contenido no puede quedar inerte.
    const estrecha = window.matchMedia?.(PANTALLA_ESTRECHA)
    function alCambiarAncho(e: MediaQueryListEvent) {
      if (!e.matches) setMenuAbierto(false)
    }
    document.addEventListener('keydown', alTeclear)
    estrecha?.addEventListener('change', alCambiarAncho)
    return () => {
      document.removeEventListener('keydown', alTeclear)
      estrecha?.removeEventListener('change', alCambiarAncho)
      boton?.focus()
    }
  }, [menuAbierto])

  if (grupos.length === 0) return <Forbidden />

  const actual = SECCIONES_CONFIGURACION.find((s) =>
    pathname.startsWith(`/configuracion/${s.ruta}`),
  )
  const grupoActual = grupos.find((g) => g.secciones.some((s) => s === actual))

  return (
    <ToastProvider>
      <div className="cfg">
        <header className="cfg__cab" inert={menuAbierto}>
          <Marca />
          <span className="cfg__etiqueta">Configuración</span>
          <NavLink to="/flota" className="cfg__volver">
            <span className="i i-20 i-left" aria-hidden="true" />
            Volver a la operación
          </NavLink>
          <div className="cfg__usuario">
            <MenuUsuario />
          </div>
        </header>
        <div className="cfg__barra" inert={menuAbierto}>
          <button
            ref={botonSecciones}
            type="button"
            className="a-btn a-btn--secondary cfg__secciones"
            aria-expanded={menuAbierto}
            aria-controls="cfg-menu"
            onClick={() => setMenuAbierto(true)}
          >
            Secciones
            {actual && <span className="cfg__secciones-actual">{actual.etiqueta}</span>}
          </button>
        </div>
        <nav
          id="cfg-menu"
          className={menuAbierto ? 'cfg__menu cfg__menu--abierto' : 'cfg__menu'}
          aria-label="Configuración"
        >
          <button
            ref={botonCerrar}
            type="button"
            className="a-icon-btn cfg__cerrar"
            aria-label="Cerrar secciones"
            onClick={() => setMenuAbierto(false)}
          >
            <span className="i i-20 i-x" aria-hidden="true" />
          </button>
          <h2 className="a-h2 cfg__menu-titulo">Configuración</h2>
          <p className="cfg__menu-sub">Parámetros de la operación</p>
          {grupos.map((g) => (
            <div key={g.etiqueta} role="group" aria-label={g.etiqueta}>
              <p className="cfg__grupo" aria-hidden="true">
                {g.etiqueta}
              </p>
              {g.secciones.map((s) => (
                <NavLink
                  key={s.ruta}
                  to={s.ruta}
                  className="cfg__item"
                  onClick={() => setMenuAbierto(false)}
                >
                  {s.etiqueta}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        {menuAbierto && (
          <div className="cfg__velo" aria-hidden="true" onClick={() => setMenuAbierto(false)} />
        )}
        <main className="cfg__contenido" inert={menuAbierto}>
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
