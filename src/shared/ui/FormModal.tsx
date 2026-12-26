import { useEffect, useId, useRef, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import './primitivas.css'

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
  /** Mensaje general de error (el que no pertenece a ningún campo), sobre el pie. */
  error?: string | null
  children: ReactNode
}

/** Panel lateral derecho con un formulario: título, cuerpo con scroll y pie Cancelar/Guardar. */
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
  error,
  children,
}: Props) {
  const idTitulo = useId()
  const ventana = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (abierto) ventana.current?.focus()
  }, [abierto])

  if (!abierto) return null

  function alTeclear(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onCerrar()
    }
  }

  function alEnviar(e: FormEvent) {
    e.preventDefault()
    if (!guardando && !guardarDeshabilitado) onGuardar()
  }

  return (
    <>
      <div className="modal__velo" onClick={onCerrar} aria-hidden="true" />
      <form
        ref={ventana}
        role="dialog"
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
          <button type="button" className="a-icon-btn" aria-label="Cerrar panel" onClick={onCerrar}>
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
    </>
  )
}
