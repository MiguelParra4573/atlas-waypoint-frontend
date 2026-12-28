import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
import './primitivas.css'
import { refSalida } from './movimiento'
import { retenerFoco } from './retenerFoco'
import { useDevolverFoco } from './useDevolverFoco'
import { Boton } from './Boton'
import type { NombreIcono } from './iconos'

type Accion =
  | { textoConfirmar?: undefined; iconoConfirmar?: NombreIcono }
  | { textoConfirmar?: string | undefined; iconoConfirmar: NombreIcono }

interface Base {
  abierto: boolean
  titulo: string
  /** Qué va a pasar y a quién; conviene nombrar el registro afectado. */
  mensaje: ReactNode
  /** Acción destructiva: el botón de confirmar sale en rojo. */
  peligro?: boolean
  /** Cómo se llama no seguir adelante; por omisión, «Cancelar». */
  textoCancelar?: string
  procesando?: boolean
  /** No deja cancelar mientras procesa; quien lo use debe acotar la duración de la petición. */
  bloqueado?: boolean
  onConfirmar: () => void
  onCancelar: () => void
}

type Props = Base & Accion

/** Confirmación modal para dar de baja, desactivar o borrar. El foco arranca en Cancelar. */
export function ConfirmDialog({
  abierto,
  titulo,
  mensaje,
  textoConfirmar = 'Confirmar',
  iconoConfirmar = 'confirmar',
  peligro = false,
  textoCancelar = 'Cancelar',
  procesando = false,
  bloqueado = false,
  onConfirmar,
  onCancelar,
}: Props) {
  const idTitulo = useId()
  const idMensaje = useId()
  const cancelar = useRef<HTMLButtonElement>(null)
  const dialogo = useRef<HTMLDivElement>(null)

  useDevolverFoco(abierto)
  useEffect(() => {
    if (abierto) cancelar.current?.focus()
  }, [abierto])

  // Con los dos botones deshabilitados el foco se perdería en la página.
  useEffect(() => {
    if (abierto && bloqueado && procesando) dialogo.current?.focus()
  }, [abierto, bloqueado, procesando])

  if (!abierto) return null

  const sinSalida = bloqueado && procesando

  function alTeclear(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      if (!sinSalida) onCancelar()
    }
    // Sin esto, Tab pasa a la ventana de debajo, donde Escape la cerraría.
    if (e.key === 'Tab' && dialogo.current) retenerFoco(e, dialogo.current)
  }

  /** Un clic en el velo no debe sacar el foco del diálogo. */
  function alPulsarVelo(e: MouseEvent) {
    if (e.target === e.currentTarget) e.preventDefault()
  }

  return (
    <div ref={refSalida} className="dialogo__velo" onKeyDown={alTeclear} onMouseDown={alPulsarVelo}>
      <div
        ref={dialogo}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        aria-describedby={idMensaje}
        // Un clic en el texto deja el foco en el diálogo y no en la página.
        tabIndex={-1}
        className="dialogo a-card"
      >
        <h2 id={idTitulo} className="a-h2">
          {titulo}
        </h2>
        <p id={idMensaje} className="dialogo__mensaje">
          {mensaje}
        </p>
        <div className="dialogo__acciones">
          <Boton ref={cancelar} icono="cancelar" disabled={sinSalida} onClick={onCancelar}>
            {textoCancelar}
          </Boton>
          <Boton
            icono={iconoConfirmar}
            variante={peligro ? 'peligro' : 'primaria'}
            disabled={procesando}
            onClick={onConfirmar}
          >
            {procesando ? 'Procesando…' : textoConfirmar}
          </Boton>
        </div>
      </div>
    </div>
  )
}
