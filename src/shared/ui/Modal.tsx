import {
  useEffect,
  useId,
  useRef,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
import './primitivas.css'
import { refSalida } from './movimiento'
import { useDevolverFoco } from './useDevolverFoco'

const ENFOCABLES = 'a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]'

/** Mantiene Tab y Shift+Tab dentro de la ventana, también cuando el foco está en ella misma. */
function retenerFoco(e: KeyboardEvent, ventana: HTMLElement) {
  const elementos = [...ventana.querySelectorAll<HTMLElement>(ENFOCABLES)].filter(
    (el) => el.tabIndex >= 0 && !el.matches(':disabled'),
  )
  const actual = document.activeElement
  const borde = e.shiftKey ? elementos[0] : elementos.at(-1)
  if (actual !== ventana && actual !== borde) return
  e.preventDefault()
  const destino = e.shiftKey ? elementos.at(-1) : elementos[0]
  destino?.focus()
}

interface Props {
  abierto: boolean
  titulo: string
  /** Línea pequeña sobre el título, p. ej. "Flota · Vehículos". */
  seccion?: string | undefined
  onCerrar: () => void
  /** Si se pasa, la ventana es un formulario y esto responde a su envío. */
  onEnviar?: () => void
  /** Ventana más ancha, para tablas. */
  ancha?: boolean | undefined
  /** Cuerpo y pie de la ventana: `modal__cuerpo` y `modal__pie`. */
  children: ReactNode
}

/**
 * Base de las ventanas centradas: velo, título, botón de cerrar, foco retenido, Escape y foco
 * devuelto al cerrar. El clic fuera no la cierra.
 */
export function Modal({ abierto, titulo, seccion, onCerrar, onEnviar, ancha, children }: Props) {
  const idTitulo = useId()
  const ventana = useRef<HTMLElement | null>(null)

  useDevolverFoco(abierto)
  useEffect(() => {
    if (abierto) ventana.current?.focus()
  }, [abierto])

  if (!abierto) return null

  function alTeclear(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onCerrar()
    }
    // El Tab de una confirmación anidada es suyo: no se toca.
    const enConfirmacion = (e.target as Element).closest('[role="alertdialog"]')
    if (e.key === 'Tab' && !enConfirmacion && ventana.current) retenerFoco(e, ventana.current)
  }

  /** Un clic en el velo no debe sacar el foco de la ventana (dejaría sin efecto Escape y Tab). */
  function alPulsarVelo(e: MouseEvent) {
    if (e.target === e.currentTarget) e.preventDefault()
  }

  function guardarVentana(elemento: HTMLElement | null) {
    ventana.current = elemento
  }

  const atributos = {
    role: 'dialog',
    'aria-modal': true,
    'aria-labelledby': idTitulo,
    tabIndex: -1,
    className: ancha ? 'modal modal--ancha' : 'modal',
    onKeyDown: alTeclear,
  } as const

  const contenido = (
    <>
      <header className="modal__cab">
        <div>
          {seccion && <p className="modal__seccion">{seccion}</p>}
          <h2 id={idTitulo} className="a-h2 modal__titulo">
            {titulo}
          </h2>
        </div>
        <button type="button" className="a-icon-btn" aria-label="Cerrar" onClick={onCerrar}>
          <span className="i i-20 i-x" aria-hidden="true" />
        </button>
      </header>
      {children}
    </>
  )

  return (
    <div ref={refSalida} className="modal__velo" onMouseDown={alPulsarVelo}>
      {onEnviar ? (
        <form
          {...atributos}
          ref={guardarVentana}
          noValidate
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            onEnviar()
          }}
        >
          {contenido}
        </form>
      ) : (
        <div {...atributos} ref={guardarVentana}>
          {contenido}
        </div>
      )}
    </div>
  )
}
