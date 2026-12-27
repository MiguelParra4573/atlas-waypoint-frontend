import { useEffect, useRef } from 'react'
import { fechaHora } from '../../../shared/tiempo'
import { Boton } from '../../../shared/ui/Boton'
import { useToast } from '../../../shared/ui/useToast'
import type { Temporal } from './temporal'

/** La contraseña temporal recién generada: se muestra una sola vez. */
export function AvisoTemporal({
  temporal,
  onCerrar,
}: {
  temporal: Temporal
  onCerrar: () => void
}) {
  const { avisar } = useToast()
  const caja = useRef<HTMLElement>(null)

  // En un efecto y no al montar el nodo: corre después de que la ventana que se cierra devuelva
  // el foco a su botón, que puede estar lejos, al pie de la tabla.
  useEffect(() => {
    caja.current?.focus({ preventScroll: true })
    caja.current?.scrollIntoView?.({ block: 'nearest' })
  }, [])

  async function copiar() {
    try {
      await navigator.clipboard.writeText(temporal.clave)
      avisar('Contraseña copiada')
    } catch {
      avisar('No se pudo copiar; selecciónala y cópiala a mano', 'error')
    }
  }

  return (
    <section
      ref={caja}
      tabIndex={-1}
      className="acc__temporal"
      role="status"
      aria-label={`Contraseña temporal de ${temporal.email}`}
    >
      <strong>Contraseña temporal de {temporal.email}</strong>
      <div>
        <code className="acc__temporal-clave">{temporal.clave}</code>
      </div>
      <p>Cópiala ahora y entrégala al usuario: no se vuelve a mostrar. Con ella inicia sesión.</p>
      {temporal.vence && (
        <p>
          Vence el {fechaHora(temporal.vence)}: si para entonces no la usó, restablece su
          contraseña.
        </p>
      )}
      <div className="acc__temporal-acciones">
        <Boton icono="copiar" variante="primaria" onClick={() => void copiar()}>
          Copiar
        </Boton>
        <Boton icono="cancelar" onClick={onCerrar}>
          Cerrar aviso
        </Boton>
      </div>
    </section>
  )
}
