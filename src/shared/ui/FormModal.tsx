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
  seccion?: string
  onCerrar: () => void
  /** Se llama al enviar el formulario (botón Guardar o Enter en un campo). */
  onGuardar: () => void
  guardando?: boolean
  /** Bloquea Guardar mientras el formulario tenga errores de validación. */
  guardarDeshabilitado?: boolean
  textoGuardar?: string
  /** Nota a la izquierda del pie, p. ej. "Se registra en Auditoría". */
  nota?: ReactNode
  /** Botones extra del pie, antes de Cancelar (p. ej. "Eliminar rol"). */
  acciones?: ReactNode
  /** Mensaje general de error (el que no pertenece a ningún campo), sobre el pie. */
  error?: string | null
  children: ReactNode
}

/**
 * Ventana modal centrada con un formulario: título, cuerpo con scroll y pie Cancelar/Guardar.
 * El clic fuera no la cierra, para no perder lo escrito.
 */
export function FormModal({
  abierto,
  titulo,
  seccion,
  onCerrar,
  onGuardar,
  guardando = false,
  guardarDeshabilitado = false,
  textoGuardar = 'Guardar',
  nota,
  acciones,
  error,
  children,
}: Props) {
  const idTitulo = useId()
  const ventana = useRef<HTMLFormElement>(null)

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

  function alEnviar(e: FormEvent) {
    e.preventDefault()
    if (!guardando && !guardarDeshabilitado) onGuardar()
  }

  return (
    <div className="modal__velo" onMouseDown={alPulsarVelo}>
      <form
        ref={ventana}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        tabIndex={-1}
        className="modal"
        noValidate
        onKeyDown={alTeclear}
        onSubmit={alEnviar}
      >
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
        <div className="modal__cuerpo">{children}</div>
        {error && (
          <p role="alert" className="modal__error">
            {error}
          </p>
        )}
        <footer className="modal__pie">
          <span className="modal__nota">{nota}</span>
          {acciones}
          <button type="button" className="a-btn a-btn--secondary" onClick={onCerrar}>
            Cancelar
          </button>
          <button
            type="submit"
            className="a-btn a-btn--primary"
            disabled={guardando || guardarDeshabilitado}
          >
            {guardando ? 'Guardando…' : textoGuardar}
          </button>
        </footer>
      </form>
    </div>
  )
}
