import { horaCorta } from '../../../shared/tiempo'
import { Boton } from '../../../shared/ui/Boton'
import type { Problema } from '../problemas'
import type { Jornada } from '../types'
import { esDelVehiculo, impideConfirmar, type Acciones } from './reglas'

function queHacer({ codigo }: Problema, jornada: Jornada, acciones: Acciones): string {
  switch (codigo) {
    case 'OVER_CAPACITY':
      if (acciones.editar) return 'Quita paquetes o cambia de vehículo.'
      return acciones.cambiarVehiculo
        ? 'Cambia de vehículo o reabre la jornada para quitar paquetes.'
        : 'La carga supera lo que admite el vehículo.'
    case 'ROUTE_MISSING':
      return 'Sin el trazo por las calles no hay horas previstas.'
    case 'VEHICLE_NOT_OPERATIONAL':
      return acciones.cambiarVehiculo ? 'Elige otro vehículo.' : 'El vehículo no está disponible.'
    case 'OVERTIME': {
      const pasa = `El regreso pasa de las ${horaCorta(jornada.returnLimitAt)}.`
      return acciones.confirmar ? `${pasa} Puedes confirmar igual.` : pasa
    }
  }
}

interface Props {
  jornada: Jornada
  problemas: Problema[]
  /** En borrador, lo que no deja confirmar se dice en el encabezado del bloque. */
  acciones: Acciones
  ocupado: boolean
  /** Lo que se puede hacer desde aquí; sin ello, el problema solo se dice. */
  onReintentarTrazo?: (() => void) | undefined
  onCambiarVehiculo?: (() => void) | undefined
}

export const ID_PROBLEMAS = 'jornada-problemas'

export function ProblemasDeJornada({
  jornada,
  problemas,
  acciones,
  ocupado,
  onReintentarTrazo,
  onCambiarVehiculo,
}: Props) {
  if (problemas.length === 0) return null
  const bloquea = acciones.confirmar && problemas.some((p) => impideConfirmar(p.codigo))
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
            <span>{queHacer(p, jornada, acciones)}</span>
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
