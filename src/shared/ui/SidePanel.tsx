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
export function SidePanel({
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
  const panel = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (abierto) panel.current?.focus()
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
      <div className="panel__velo" onClick={onCerrar} aria-hidden="true" />
      <form
        ref={panel}
        role="dialog"
        aria-labelledby={idTitulo}
        tabIndex={-1}
        className="panel"
        noValidate
        onKeyDown={alTeclear}
        onSubmit={alEnviar}
      >
        <header className="panel__cab">
          <div>
            {seccion && <p className="panel__seccion">{seccion}</p>}
            <h2 id={idTitulo} className="a-h2 panel__titulo">
              {titulo}
            </h2>
          </div>
          <button type="button" className="a-icon-btn" aria-label="Cerrar panel" onClick={onCerrar}>
            <span className="i i-20 i-x" aria-hidden="true" />
          </button>
        </header>
        <div className="panel__cuerpo">{children}</div>
        {error && (
          <p role="alert" className="panel__error">
            {error}
          </p>
        )}
        <footer className="panel__pie">
          <span className="panel__nota">{nota}</span>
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
