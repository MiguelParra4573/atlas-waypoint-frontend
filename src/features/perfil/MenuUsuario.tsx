import { useState } from 'react'
import { Link, useLocation, useMatch, useNavigate } from 'react-router'
import { logout } from '../auth/authService'
import { useTieneAlgunPermiso } from '../auth/sessionStore'
import { PERMISOS_CONFIGURACION } from '../configuracion/secciones'
import '../../shared/ui/iconosNavegacion.css'
import { refSalida } from '../../shared/ui/movimiento'
import { useMenu } from '../../shared/ui/useMenu'
import { Avatar } from './Avatar'
import './perfil.css'
import { PerfilModal } from './PerfilModal'
import { usePerfil } from './usePerfil'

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
  const [enPerfil, setEnPerfil] = useState(false)
  // Abierto solo en la ruta donde se abrió: si se navega por otro lado, se cierra.
  const {
    abierto,
    raiz,
    boton,
    menu,
    idBoton,
    idMenu,
    alternar,
    cerrarYVolverAlBoton,
    alTeclearBoton,
    alTeclearMenu,
  } = useMenu(pathname)
  const idCabecera = `${idMenu}-cabecera`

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

  const nombre = perfil?.fullName ?? 'Mi cuenta'
  const cargo = perfil?.jobTitle || perfil?.roleName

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
          aria-label={`${perfil ? `${nombre}, ${cargo}` : nombre}, menú de usuario`}
          onClick={alternar}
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
                  <span className="menuusr__cargo" title={cargo}>
                    {cargo}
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
                    <p className="menuusr__cargo">{cargo}</p>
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
