import { horaCorta } from '../../../shared/tiempo'
import { enKilometros, enKilos } from '../problemas'
import type { Jornada } from '../types'
import { totalDePaquetes } from './reglas'

const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

interface Dato {
  nombre: string
  valor: string
  /** Sale del trazo: se atenúa mientras se recalcula. */
  delTrazo?: boolean
}

/** La ruta en una línea. */
export function ResumenDeRuta({
  jornada: j,
  recalculando,
}: {
  jornada: Jornada
  recalculando: boolean
}) {
  const { capacityKg } = j.vehicle
  const { distanceM, plannedReturnAt } = j.route
  const datos: Dato[] = [
    { nombre: 'Paradas', valor: String(j.stops.length) },
    { nombre: 'Paquetes', valor: String(totalDePaquetes(j.stops)) },
    {
      nombre: 'Carga',
      valor:
        capacityKg === null
          ? `${enKilos(j.totalKg)}, sin tope`
          : `${enKilos(j.totalKg)} de ${enKilos(capacityKg)}`,
    },
    {
      nombre: 'Distancia',
      valor: distanceM == null ? '—' : enKilometros(distanceM),
      delTrazo: true,
    },
    { nombre: 'Salida', valor: horaCorta(j.departureAt) },
    {
      nombre: 'Regreso previsto',
      valor: plannedReturnAt ? horaCorta(plannedReturnAt) : '—',
      delTrazo: true,
    },
    { nombre: 'Hora límite', valor: horaCorta(j.returnLimitAt) },
  ]
  return (
    <>
      <dl className="jornada__resumen" aria-label={cuantos(j.stops.length, 'parada', 'paradas')}>
        {datos.map((d) => (
          <div key={d.nombre} className={d.delTrazo && recalculando ? 'jornada__viejo' : undefined}>
            <dt>{d.nombre}</dt>
            <dd className="num">{d.valor}</dd>
          </div>
        ))}
      </dl>
      <p role="status" className="jornada__recalculando muted">
        {recalculando && 'Recalculando horas y trazo…'}
      </p>
    </>
  )
}
