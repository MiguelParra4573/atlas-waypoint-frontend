import { horaCorta } from '../../../shared/tiempo'
import { problemasDe, type Problema } from '../problemas'
import type { Jornada } from '../types'
import { datosDeProblemas, impideConfirmar } from './reglas'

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
}

export const ID_PROBLEMAS = 'jornada-problemas'

export function ProblemasDeJornada({ jornada, editable, porConfirmar }: Props) {
  const problemas = problemasDe(datosDeProblemas(jornada))
  if (problemas.length === 0) return null
  const bloquea = porConfirmar && problemas.some((p) => impideConfirmar(p.codigo))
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
          </li>
        ))}
      </ul>
    </section>
  )
}
