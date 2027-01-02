import { horaCorta } from '../../../shared/tiempo'
import { enKilos } from '../problemas'
import type { Parada } from '../types'
import { llegaTarde } from './reglas'

interface Props {
  parada: Parada
  elegida: boolean
  recalculando: boolean
  onElegir: (id: string) => void
}

export function ParadaDeRuta({ parada: p, elegida, recalculando, onElegir }: Props) {
  const llegada = p.plannedArrivalAt
  return (
    <li
      className={elegida ? 'jornada__parada a-card es-elegida' : 'jornada__parada a-card'}
      data-parada={p.id}
    >
      <h3>
        <button
          type="button"
          className="jornada__senalar"
          aria-pressed={elegida}
          onClick={() => onElegir(p.id)}
        >
          <span className="jornada__letra">{p.letter}</span>
          <span>{p.address}</span>
        </button>
      </h3>
      <p className={recalculando ? 'jornada__llegada jornada__viejo' : 'jornada__llegada'}>
        Llegada prevista <strong className="num">{llegada ? horaCorta(llegada) : '—'}</strong>
      </p>
      <ul className="jornada__paquetes" aria-label={`Paquetes de la parada ${p.letter}`}>
        {p.packages.map((q) => (
          <li key={q.deliveryId}>
            <div className="jornada__paquete">
              <strong>{q.code}</strong>
              <span>{q.recipient}</span>
              <span className="muted num">
                {enKilos(q.cargoKg)} · {horaCorta(q.windowStart)}–{horaCorta(q.windowEnd)}
              </span>
            </div>
            {!recalculando && llegaTarde(llegada, q.windowEnd) && (
              <p className="a-badge is-wa">
                <span className="i i-late" aria-hidden="true" />
                Llega después de las {horaCorta(q.windowEnd)}
              </p>
            )}
          </li>
        ))}
      </ul>
    </li>
  )
}
