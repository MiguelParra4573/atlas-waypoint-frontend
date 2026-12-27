import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useLocation, useMatch, useNavigate } from 'react-router'
import { logout } from '../auth/authService'
import { useTieneAlgunPermiso } from '../auth/sessionStore'
import { PERMISOS_CONFIGURACION } from '../configuracion/secciones'
import '../../shared/ui/iconosNavegacion.css'
import { refSalida } from '../../shared/ui/movimiento'
import { Avatar } from './Avatar'
import './perfil.css'
import { PerfilModal } from './PerfilModal'
import { usePerfil } from './usePerfil'

/** Dónde se abrió el menú y qué ítem recibe el foco al abrirlo. */
interface Apertura {
  ruta: string
  foco: 'primero' | 'ultimo'
}

const itemsDe = (menu: HTMLElement | null) => [
  ...(menu?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []),
]

interface Props {
  /** El botón muestra solo el círculo de iniciales; nombre y cargo se leen al desplegar. */
  compacto?: boolean
}

/**
 * Menú de usuario (patrón "menu button" de WAI-ARIA): avatar, nombre y cargo, con las acciones de
 * la cuenta. Vive abajo a la izquierda y se abre hacia arriba. Funciona aunque el perfil no haya
 * cargado.
 */
export function MenuUsuario({ compacto = false }: Props) {
  const { perfil, cargando } = usePerfil()
  const veConfiguracion = useTieneAlgunPermiso(PERMISOS_CONFIGURACION)
  const enConfiguracion = useMatch('/configuracion/*') !== null
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [apertura, setApertura] = useState<Apertura | null>(null)
  const [enPerfil, setEnPerfil] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const id = useId()
  const idBoton = `${id}-boton`
  const idMenu = `${id}-menu`
  const idCabecera = `${id}-cabecera`
  // Abierto solo en la ruta donde se abrió: si se navega por otro lado, se cierra.
  const abierto = apertura?.ruta === pathname
  const foco = apertura?.foco

  useEffect(() => {
    if (!abierto) return
    itemsDe(menu.current)
      .at(foco === 'ultimo' ? -1 : 0)
      ?.focus()

    function alPulsarFuera(e: Event) {
      if (!raiz.current?.contains(e.target as Node)) setApertura(null)
    }
    // En la captura: el mapa detiene la propagación de sus propios controles.
    document.addEventListener('pointerdown', alPulsarFuera, true)
    return () => document.removeEventListener('pointerdown', alPulsarFuera, true)
  }, [abierto, foco])

  const abrir = (enFoco: Apertura['foco']) => setApertura({ ruta: pathname, foco: enFoco })
  const cerrar = () => setApertura(null)

  function cerrarYVolverAlBoton() {
    boton.current?.focus()
    cerrar()
  }

  function abrirPerfil() {
    // El foco vuelve antes al botón: la ventana lo devolverá ahí al cerrarse.
    cerrarYVolverAlBoton()
    setEnPerfil(true)
  }

  async function cerrarSesion() {
    cerrarYVolverAlBoton()
    await logout()
    void navigate('/login', { replace: true })
  }

  function alTeclearBoton(e: KeyboardEvent) {
    // Con el menú abierto y el foco de vuelta en el botón, Escape y Tab también lo cierran.
    if (abierto && (e.key === 'Escape' || e.key === 'Tab')) {
      // Este Escape es del menú: no debe cerrar también el panel que lo contiene.
      if (e.key === 'Escape') e.stopPropagation()
      return cerrar()
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const destino = e.key === 'ArrowDown' ? 'primero' : 'ultimo'
    if (abierto)
      itemsDe(menu.current)
        .at(destino === 'ultimo' ? -1 : 0)
        ?.focus()
    else abrir(destino)
  }

  function alTeclearMenu(e: KeyboardEvent) {
    // Sin prevenir el Tab: con el foco ya en el botón, el navegador sigue desde ahí.
    if (e.key === 'Tab') return cerrarYVolverAlBoton()
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      return cerrarYVolverAlBoton()
    }
    const enfocado = document.activeElement as HTMLElement
    // Un enlace no se activa solo con la barra espaciadora; un botón sí.
    if (e.key === ' ' && enfocado.tagName === 'A') {
      e.preventDefault()
      return enfocado.click()
    }
    const lista = itemsDe(menu.current)
    const actual = lista.indexOf(enfocado)
    const destinos: Record<string, number> = {
      ArrowDown: (actual + 1) % lista.length,
      ArrowUp: actual <= 0 ? lista.length - 1 : actual - 1,
      Home: 0,
      End: lista.length - 1,
    }
    const destino = destinos[e.key]
    if (destino === undefined) return
    e.preventDefault()
    lista[destino]?.focus()
  }

  const nombre = perfil?.fullName ?? 'Mi cuenta'

  return (
    <>
      <div className={compacto ? 'menuusr menuusr--compacto' : 'menuusr'} ref={raiz}>
        <button
          ref={boton}
          id={idBoton}
          type="button"
          className="menuusr__boton"
          aria-haspopup="menu"
          aria-expanded={abierto}
          aria-controls={abierto ? idMenu : undefined}
          aria-label={`${perfil ? `${nombre}, ${perfil.roleName}` : nombre}, menú de usuario`}
          onClick={() => (abierto ? cerrar() : abrir('primero'))}
          onKeyDown={alTeclearBoton}
        >
          <Avatar nombre={perfil?.fullName} />
          {!compacto && (
            <>
              <span className="menuusr__texto">
                <span className="menuusr__nombre" title={perfil?.fullName}>
                  {nombre}
                </span>
                {perfil && (
                  <span className="menuusr__cargo" title={perfil.roleName}>
                    {perfil.roleName}
                  </span>
                )}
              </span>
              <span className="i i-down menuusr__flecha" aria-hidden="true" />
            </>
          )}
        </button>

        {abierto && (
          <div ref={refSalida} className="menuusr__panel">
            <div className="menuusr__cabecera" id={idCabecera}>
              <Avatar nombre={perfil?.fullName} tamano="md" />
              <div className="menuusr__datos">
                {perfil ? (
                  <>
                    <p className="menuusr__nombre">{perfil.fullName}</p>
                    <p className="menuusr__correo" title={perfil.email}>
                      {perfil.email}
                    </p>
                    <p className="menuusr__cargo">{perfil.roleName}</p>
                  </>
                ) : (
                  <p className="menuusr__cargo">
                    {cargando ? 'Cargando tus datos…' : 'No se pudieron cargar tus datos.'}
                  </p>
                )}
              </div>
            </div>
            <div
              ref={menu}
              id={idMenu}
              role="menu"
              className="menuusr__lista"
              aria-labelledby={idBoton}
              aria-describedby={idCabecera}
              onKeyDown={alTeclearMenu}
            >
              <button
                type="button"
                role="menuitem"
                tabIndex={-1}
                className="menuusr__item"
                aria-haspopup="dialog"
                onClick={abrirPerfil}
              >
                <span className="i i-user" aria-hidden="true" />
                Mi perfil
              </button>
              {enConfiguracion ? (
                <Link to="/flota" role="menuitem" tabIndex={-1} className="menuusr__item">
                  <span className="i i-map" aria-hidden="true" />
                  Torre de control
                </Link>
              ) : (
                veConfiguracion && (
                  <Link to="/configuracion" role="menuitem" tabIndex={-1} className="menuusr__item">
                    <span className="i i-settings" aria-hidden="true" />
                    Configuración
                  </Link>
                )
              )}
              <Link to="/cambiar-clave" role="menuitem" tabIndex={-1} className="menuusr__item">
                <span className="i i-key" aria-hidden="true" />
                Cambiar contraseña
              </Link>
              <div role="separator" className="menuusr__separador" />
              <button
                type="button"
                role="menuitem"
                tabIndex={-1}
                className="menuusr__item"
                onClick={() => void cerrarSesion()}
              >
                <span className="i i-logout" aria-hidden="true" />
                Cerrar sesión
              </button>
            </div>
          </div>
        )}
      </div>
      {enPerfil && <PerfilModal onCerrar={() => setEnPerfil(false)} />}
    </>
  )
}
