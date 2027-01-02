import { horaCorta } from '../../../shared/tiempo'
import { llegaTarde } from '../detalle/reglas'
import { enKilos } from '../problemas'
import type { Parada } from '../types'
import { Casilla } from './OrdenDeCarga'

/** Las paradas en el orden de reparto, con sitio para anotar lo que pasó en cada entrega. */
export function ParadasDeHoja({ paradas }: { paradas: Parada[] }) {
  return (
    <section>
      <h2>Paradas en orden</h2>
      <ol className="hoja__paradas" aria-label="Paradas en orden">
        {paradas.map((p) => (
          <li key={p.id} className="hoja__parada">
            <h3>
              <span className="hoja__letra">{p.letter}</span>
              <span className="hoja__direccion">{p.address}</span>
              <span className="hoja__llegada">
                {p.plannedArrivalAt
                  ? `Llegada ${horaCorta(p.plannedArrivalAt)}`
                  : 'Llegada sin calcular'}
              </span>
            </h3>
            <ul>
              {p.packages.map((q) => (
                <li key={q.deliveryId}>
                  <p>
                    <strong>{q.code}</strong> · {q.recipient} · {enKilos(q.cargoKg)} · de{' '}
                    {horaCorta(q.windowStart)} a {horaCorta(q.windowEnd)}
                    {llegaTarde(p.plannedArrivalAt, q.windowEnd) && (
                      <strong> · Se llega después de la franja</strong>
                    )}
                  </p>
                  <p className="hoja__firma">
                    <span>
                      <Casilla />
                      Entregado
                    </span>
                    <span>
                      <Casilla />
                      No entregado
                    </span>
                    <span className="hoja__linea">Motivo o firma:</span>
                  </p>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  )
}
