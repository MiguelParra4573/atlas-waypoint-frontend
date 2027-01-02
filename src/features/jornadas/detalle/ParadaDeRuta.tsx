import type { PointerEvent } from 'react'
import { horaCorta } from '../../../shared/tiempo'
import { enKilos } from '../problemas'
import type { PaqueteDeParada, Parada } from '../types'
import { llegaTarde } from './reglas'

interface Orden {
  primera: boolean
  ultima: boolean
  ocupada: boolean
  arrastrada: boolean
  onMover: (paso: -1 | 1) => void
  onAgarrar: (e: PointerEvent) => void
}

interface Props {
  parada: Parada
  elegida: boolean
  recalculando: boolean
  onElegir: (id: string) => void
  /** Si falta, la parada no se mueve desde aquí. */
  orden?: Orden | undefined
  /** Si falta, los paquetes no se quitan desde aquí. */
  onQuitar?: ((paquete: PaqueteDeParada) => void) | undefined
  ocupada: boolean
}

const PASOS = [
  { paso: -1, verbo: 'Subir', icono: 'i-up' },
  { paso: 1, verbo: 'Bajar', icono: 'i-down' },
] as const

export function ParadaDeRuta({
  parada: p,
  elegida,
  recalculando,
  onElegir,
  orden,
  onQuitar,
  ocupada,
}: Props) {
  const llegada = p.plannedArrivalAt
  const clases = [
    'jornada__parada a-card',
    elegida && 'es-elegida',
    orden?.arrastrada && 'es-arrastrada',
  ]
  return (
    <li className={clases.filter(Boolean).join(' ')} data-parada={p.id}>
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
      {orden && (
        <div className="jornada__mover">
          {/* Solo para ratón y dedo: con el teclado están los botones. */}
          <span className="jornada__agarre" aria-hidden="true" onPointerDown={orden.onAgarrar}>
            ⠿
          </span>
          {PASOS.map(({ paso, verbo, icono }) => {
            const alTope = paso === -1 ? orden.primera : orden.ultima
            return (
              <button
                key={paso}
                type="button"
                className="a-icon-btn"
                data-paso={paso}
                aria-label={`${verbo} la parada ${p.letter}: ${p.address}`}
                title={verbo}
                // Deshabilitado de verdad soltaría el foco al llegar al extremo.
                aria-disabled={alTope || orden.ocupada || undefined}
                onClick={() => orden.onMover(paso)}
              >
                <span className={`i ${icono}`} aria-hidden="true" />
              </button>
            )
          })}
        </div>
      )}
      <p className={recalculando ? 'jornada__llegada jornada__viejo' : 'jornada__llegada'}>
        Llegada prevista <strong className="num">{llegada ? horaCorta(llegada) : '—'}</strong>
      </p>
      <ul className="jornada__paquetes" aria-label={`Paquetes de la parada ${p.letter}`}>
        {p.packages.map((q) => (
          <li key={q.deliveryId}>
            <div className="jornada__paquete">
              <div className="jornada__datos">
                <strong>{q.code}</strong>
                <span>{q.recipient}</span>
                <span className="muted num">
                  {enKilos(q.cargoKg)} · {horaCorta(q.windowStart)}–{horaCorta(q.windowEnd)}
                </span>
              </div>
              {onQuitar && (
                <button
                  type="button"
                  className="a-icon-btn jornada__quitar"
                  aria-label={`Quitar el paquete ${q.code}`}
                  title="Quitar paquete"
                  disabled={ocupada}
                  onClick={() => onQuitar(q)}
                >
                  <span className="i i-trash" aria-hidden="true" />
                </button>
              )}
            </div>
            {llegaTarde(llegada, q.windowEnd) && (
              <p className={recalculando ? 'a-badge is-wa jornada__viejo' : 'a-badge is-wa'}>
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
