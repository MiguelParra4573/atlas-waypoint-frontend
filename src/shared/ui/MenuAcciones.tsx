import { useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import { Boton } from './Boton'
import { aLaVista, MARGEN, SEPARACION, seguirMovimiento } from './flotante'
import { CLASE_ICONO, type NombreIcono } from './iconos'
import './menuAcciones.css'
import { refSalida } from './movimiento'
import { useMenu } from './useMenu'

export interface Accion {
  texto: string
  icono: NombreIcono
  /** El icono va en rojo. */
  peligro?: boolean
  onElegir: () => void
}

interface Props {
  /** Nombre accesible del botón; conviene nombrar el registro, p. ej. "Más acciones de Ana". */
  etiqueta: string
  acciones: Accion[]
}

/** Pega el panel al botón: debajo si cabe y arriba si no, siempre dentro de la ventana. */
function ubicar(boton: HTMLElement, panel: HTMLElement) {
  const r = boton.getBoundingClientRect()
  const alto = panel.offsetHeight
  const debajo = window.innerHeight - r.bottom - SEPARACION
  const arriba = alto > debajo && r.top - SEPARACION > debajo
  const top = arriba ? Math.max(MARGEN, r.top - SEPARACION - alto) : r.bottom + SEPARACION
  const maximo = window.innerWidth - panel.offsetWidth - MARGEN
  panel.style.top = `${top}px`
  panel.style.left = `${Math.max(MARGEN, Math.min(r.right - panel.offsetWidth, maximo))}px`
}

/**
 * Botón «Más» con las acciones secundarias de una fila. El menú se pinta en el `body` para que el
 * desplazamiento de la tabla o el final de la página no lo recorten.
 */
export function MenuAcciones({ etiqueta, acciones }: Props) {
  const {
    abierto,
    raiz,
    boton,
    menu,
    idBoton,
    idMenu,
    alternar,
    cerrar,
    cerrarYVolverAlBoton,
    alTeclearBoton,
    alTeclearMenu,
  } = useMenu()

  // De maquetación: el panel debe estar en su sitio antes de que reciba el foco.
  useLayoutEffect(() => {
    if (!abierto) return
    function colocar() {
      if (boton.current && menu.current) ubicar(boton.current, menu.current)
    }
    function alDesplazar() {
      if (!boton.current || aLaVista(boton.current)) return colocar()
      // Sin desplazar de vuelta: el foco regresa al botón donde haya quedado.
      if (menu.current?.contains(document.activeElement)) {
        boton.current.focus({ preventScroll: true })
      }
      cerrar()
    }
    colocar()
    return seguirMovimiento(colocar, alDesplazar)
  }, [abierto, boton, menu, cerrar])

  return (
    <div className="menuacc" ref={raiz}>
      <Boton
        ref={boton}
        id={idBoton}
        icono="mas"
        tamano="sm"
        aria-label={etiqueta}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-controls={abierto ? idMenu : undefined}
        onClick={alternar}
        onKeyDown={alTeclearBoton}
      >
        Más
      </Boton>
      {abierto &&
        createPortal(
          <div ref={refSalida}>
            <div
              ref={menu}
              id={idMenu}
              role="menu"
              className="menuacc__panel"
              aria-labelledby={idBoton}
              onKeyDown={alTeclearMenu}
            >
              {acciones.map((a) => (
                <button
                  key={a.texto}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  className={a.peligro ? 'menuacc__item menuacc__item--peligro' : 'menuacc__item'}
                  onClick={() => {
                    // El foco vuelve antes al botón: la ventana que se abra lo devolverá ahí.
                    cerrarYVolverAlBoton()
                    a.onElegir()
                  }}
                >
                  <span className={`i ${CLASE_ICONO[a.icono]}`} aria-hidden="true" />
                  {a.texto}
                </button>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
