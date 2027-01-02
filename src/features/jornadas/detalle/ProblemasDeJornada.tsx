import { horaCorta } from '../../../shared/tiempo'
import { Boton } from '../../../shared/ui/Boton'
import { problemasDe, type Problema } from '../problemas'
import type { Jornada } from '../types'
import { datosDeProblemas, esDelVehiculo, impideConfirmar } from './reglas'

function queHacer({ codigo }: Problema, jornada: Jornada, editable: boolean): string {
  switch (codigo) {
    case 'OVER_CAPACITY':
      return editable
        ? 'Quita paquetes o cambia de vehículo.'
        : 'La carga supera lo que admite el vehículo.'
    case 'ROUTE_MISSING':
      return 'Sin el trazo por las calles no hay horas previstas.'
    case 'VEHICLE_NOT_OPERATIONAL':
      return editable ? 'Elige otro vehículo.' : 'No puede salir a la calle.'
    case 'OVERTIME':
      return `El regreso pasa de las ${horaCorta(jornada.returnLimitAt)}. No impide confirmar.`
  }
}

interface Props {
  jornada: Jornada
  /** Se puede corregir desde aquí. */
  editable: boolean
  /** En borrador, lo que no deja confirmar se dice en el encabezado del bloque. */
  porConfirmar: boolean
  ocupado: boolean
  /** Lo que se puede hacer desde aquí; sin ello, el problema solo se dice. */
  onReintentarTrazo?: (() => void) | undefined
  onCambiarVehiculo?: (() => void) | undefined
}

export const ID_PROBLEMAS = 'jornada-problemas'

export function ProblemasDeJornada({
  jornada,
  editable,
  porConfirmar,
  ocupado,
  onReintentarTrazo,
  onCambiarVehiculo,
}: Props) {
  const problemas = problemasDe(datosDeProblemas(jornada))
  if (problemas.length === 0) return null
  const bloquea = porConfirmar && problemas.some((p) => impideConfirmar(p.codigo))
  // El cambio de vehículo se ofrece una sola vez, aunque dos problemas lo pidan.
  const delVehiculo = problemas.find((p) => esDelVehiculo(p.codigo))?.codigo
  return (
    <section id={ID_PROBLEMAS} className="jornada__problemas" aria-label="Problemas de la ruta">
      <h2 className="a-cap">{bloquea ? 'No se puede confirmar todavía' : 'Avisos'}</h2>
      <ul>
        {problemas.map((p) => (
          <li key={p.codigo}>
            <span className={impideConfirmar(p.codigo) ? 'a-badge is-er' : 'a-badge is-wa'}>
              <span
                className={impideConfirmar(p.codigo) ? 'i i-alert' : 'i i-late'}
                aria-hidden="true"
              />
              {p.texto}
            </span>
            <span>{queHacer(p, jornada, editable)}</span>
            {p.codigo === 'ROUTE_MISSING' && onReintentarTrazo && (
              <Boton icono="reintentar" tamano="sm" disabled={ocupado} onClick={onReintentarTrazo}>
                Reintentar el trazo
              </Boton>
            )}
            {p.codigo === delVehiculo && onCambiarVehiculo && (
              <Boton icono="asignar" tamano="sm" disabled={ocupado} onClick={onCambiarVehiculo}>
                Cambiar vehículo
              </Boton>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
