import { useEffect, useId, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { Forbidden } from '../auth/RequirePermission'
import { useSessionStore } from '../auth/sessionStore'
import { MenuUsuario } from '../perfil/MenuUsuario'
import '../../shared/ui/iconosNavegacion.css'
import { Boton } from '../../shared/ui/Boton'
import { Marca } from '../../shared/ui/Marca'
import { refSalida } from '../../shared/ui/movimiento'
import { ToastProvider } from '../../shared/ui/Toast'
import { SeccionContext } from './seccionActual'
import { gruposPermitidos, SECCIONES_CONFIGURACION } from './secciones'
import { useGruposContraidos } from './useGruposContraidos'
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

  const actual = SECCIONES_CONFIGURACION.find((s) =>
    pathname.startsWith(`/configuracion/${s.ruta}`),
  )
  const grupoActual = grupos.find((g) => g.secciones.some((s) => s === actual))
  const { contraidos, alternar } = useGruposContraidos(grupoActual?.tono, pathname)
  const idGrupos = useId()

  if (grupos.length === 0) return <Forbidden />

  return (
    <ToastProvider>
      <div className="cfg">
        <header className="cfg__cab" inert={menuAbierto}>
          <Marca />
          <span className="cfg__etiqueta">Configuración</span>
          {/* El texto visible se acorta en pantallas muy estrechas; el nombre no cambia. */}
          <NavLink to="/flota" className="cfg__volver" aria-label="Volver a la operación">
            <span className="i i-20 i-left" aria-hidden="true" />
            <span>
              Volver <span className="cfg__volver-resto">a la operación</span>
            </span>
          </NavLink>
        </header>
        <div className="cfg__barra" inert={menuAbierto}>
          <Boton
            ref={botonSecciones}
            icono="menu"
            className="cfg__secciones"
            aria-expanded={menuAbierto}
            aria-controls="cfg-menu"
            onClick={() => setMenuAbierto(true)}
          >
            Secciones {actual && <span className="cfg__secciones-actual">{actual.etiqueta}</span>}
          </Boton>
        </div>
        <div id="cfg-menu" className={menuAbierto ? 'cfg__menu cfg__menu--abierto' : 'cfg__menu'}>
          <button
            ref={botonCerrar}
            type="button"
            className="a-icon-btn cfg__cerrar"
            aria-label="Cerrar secciones"
            onClick={() => setMenuAbierto(false)}
          >
            <span className="i i-20 i-x" aria-hidden="true" />
          </button>
          <nav className="cfg__lista" aria-label="Configuración">
            {grupos.map((g) => {
              const abierto = !contraidos.includes(g.tono)
              const idOpciones = `${idGrupos}-${g.tono}`
              // Contraído, el grupo dice que la pantalla abierta está dentro.
              const oculta = !abierto && g === grupoActual ? actual : undefined
              return (
                <div
                  key={g.etiqueta}
                  className="cfg__bloque"
                  role="group"
                  aria-label={g.etiqueta}
                  data-tono={g.tono}
                >
                  <button
                    type="button"
                    className="cfg__grupo"
                    aria-expanded={abierto}
                    aria-controls={idOpciones}
                    data-actual={oculta ? true : undefined}
                    onClick={() => alternar(g.tono)}
                  >
                    <span className={`i i-20 ${g.icono} cfg__grupo-icono`} aria-hidden="true" />
                    <span className="cfg__grupo-texto">
                      <span className="cfg__grupo-nombre">{g.etiqueta}</span>
                      {oculta && (
                        <>
                          {' '}
                          <span className="cfg__grupo-actual">Estás en {oculta.etiqueta}</span>
                        </>
                      )}
                    </span>
                    <span className="i i-down cfg__grupo-flecha" aria-hidden="true" />
                  </button>
                  <div id={idOpciones} className="cfg__opciones" hidden={!abierto}>
                    {g.secciones.map((s) => (
                      <NavLink
                        key={s.ruta}
                        to={s.ruta}
                        className="cfg__item"
                        onClick={() => setMenuAbierto(false)}
                      >
                        <span className={`i ${s.icono}`} aria-hidden="true" />
                        {s.etiqueta}
                      </NavLink>
                    ))}
                  </div>
                </div>
              )
            })}
          </nav>
          <div className="cfg__perfil">
            <MenuUsuario />
          </div>
        </div>
        {menuAbierto && (
          <div
            ref={refSalida}
            className="cfg__velo"
            aria-hidden="true"
            onClick={() => setMenuAbierto(false)}
          />
        )}
        <main className="cfg__contenido" inert={menuAbierto}>
          <SeccionContext
            value={
              actual && grupoActual
                ? {
                    etiqueta: actual.etiqueta,
                    grupo: grupoActual.etiqueta,
                    tono: grupoActual.tono,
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
