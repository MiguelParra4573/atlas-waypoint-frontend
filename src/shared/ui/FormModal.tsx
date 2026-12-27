import type { ReactNode } from 'react'
import { Modal } from './Modal'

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
  /** Ventana más ancha, para tablas. */
  ancha?: boolean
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
  ancha,
  children,
}: Props) {
  function alEnviar() {
    if (!guardando && !guardarDeshabilitado) onGuardar()
  }

  return (
    <Modal
      abierto={abierto}
      titulo={titulo}
      seccion={seccion}
      ancha={ancha}
      onCerrar={onCerrar}
      onEnviar={alEnviar}
    >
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
    </Modal>
  )
}
