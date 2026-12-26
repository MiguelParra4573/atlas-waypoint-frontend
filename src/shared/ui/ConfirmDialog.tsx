import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import './primitivas.css'
import { useDevolverFoco } from './useDevolverFoco'

interface Props {
  abierto: boolean
  titulo: string
  /** Qué va a pasar y a quién; conviene nombrar el registro afectado. */
  mensaje: ReactNode
  textoConfirmar?: string
  /** Acción destructiva: el botón de confirmar sale en rojo. */
  peligro?: boolean
  procesando?: boolean
  onConfirmar: () => void
  onCancelar: () => void
}

/** Confirmación modal para dar de baja, desactivar o borrar. El foco arranca en Cancelar. */
export function ConfirmDialog({
  abierto,
  titulo,
  mensaje,
  textoConfirmar = 'Confirmar',
  peligro = false,
  procesando = false,
  onConfirmar,
  onCancelar,
}: Props) {
  const idTitulo = useId()
  const idMensaje = useId()
  const cancelar = useRef<HTMLButtonElement>(null)

  useDevolverFoco(abierto)
  useEffect(() => {
    if (abierto) cancelar.current?.focus()
  }, [abierto])

  if (!abierto) return null

  function alTeclear(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onCancelar()
    }
  }

  return (
    <div className="dialogo__velo" onKeyDown={alTeclear}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        aria-describedby={idMensaje}
        className="dialogo a-card"
      >
        <h2 id={idTitulo} className="a-h2">
          {titulo}
        </h2>
        <p id={idMensaje} className="dialogo__mensaje">
          {mensaje}
        </p>
        <div className="dialogo__acciones">
          <button
            ref={cancelar}
            type="button"
            className="a-btn a-btn--secondary"
            onClick={onCancelar}
          >
            Cancelar
          </button>
          <button
            type="button"
            className={peligro ? 'a-btn a-btn--danger' : 'a-btn a-btn--primary'}
            disabled={procesando}
            onClick={onConfirmar}
          >
            {procesando ? 'Procesando…' : textoConfirmar}
          </button>
        </div>
      </div>
    </div>
  )
}
