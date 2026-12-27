import { fechaHora } from '../../../shared/tiempo'
import { Boton } from '../../../shared/ui/Boton'
import { useToast } from '../../../shared/ui/useToast'
import type { Temporal } from './temporal'

// Fuera del componente: con una referencia estable solo se desplaza al aparecer.
const traerALaVista = (nodo: HTMLElement | null) => nodo?.scrollIntoView?.({ block: 'nearest' })

/** La contraseña temporal recién generada: se muestra una sola vez. */
export function AvisoTemporal({
  temporal,
  onCerrar,
}: {
  temporal: Temporal
  onCerrar: () => void
}) {
  const { avisar } = useToast()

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
      ref={traerALaVista}
      className="acc__temporal"
      role="status"
      aria-label="Contraseña temporal"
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
