import { Link } from 'react-router'
import { horaCorta } from '../../shared/tiempo'
import { EnlaceInterno } from '../../shared/ui/EnlaceInterno'
import { EtiquetaDeEstado } from '../../shared/ui/EtiquetaDeEstado'
import { PANTALLAS_DE_JORNADA } from './pantallas'
import { enKilometros, enKilos, problemasDe } from './problemas'
import type { ResumenJornada } from './types'

const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

export function FilaJornada({ jornada: j }: { jornada: ResumenJornada }) {
  const problemas = problemasDe(j)
  const { plate, capacityKg } = j.vehicle
  const conHoja =
    PANTALLAS_DE_JORNADA.detalle && (j.status === 'CONFIRMED' || j.status === 'IN_PROGRESS')
  const datos = [
    [
      'Recorrido',
      `${cuantos(j.stopCount, 'parada', 'paradas')} · ${cuantos(j.packageCount, 'paquete', 'paquetes')}`,
    ],
    [
      'Carga',
      capacityKg === null
        ? `${enKilos(j.totalKg)}, sin tope`
        : `${enKilos(j.totalKg)} de ${enKilos(capacityKg)}`,
    ],
    ['Distancia', j.distanceM == null ? '—' : enKilometros(j.distanceM)],
    ['Salida', horaCorta(j.departureAt)],
    ['Regreso previsto', j.plannedReturnAt ? horaCorta(j.plannedReturnAt) : '—'],
  ] as const

  return (
    <li className="jornadas__fila a-card">
      <div className="jornadas__quien">
        <h2>
          {PANTALLAS_DE_JORNADA.detalle ? (
            <Link
              to={`/jornadas/${j.id}`}
              className="jornadas__enlace a-placa"
              aria-label={`Ver la ruta de ${plate}`}
            >
              {plate}
            </Link>
          ) : (
            <span className="a-placa">{plate}</span>
          )}
        </h2>
        <EtiquetaDeEstado catalogo="jornada" codigo={j.status} conIcono />
        <span className="muted">{j.center.name}</span>
      </div>
      <dl className="jornadas__datos">
        {datos.map(([nombre, valor]) => (
          <div key={nombre}>
            <dt>{nombre}</dt>
            <dd className="num">{valor}</dd>
          </div>
        ))}
      </dl>
      {conHoja && (
        <div className="jornadas__hoja">
          <EnlaceInterno
            a={`/jornadas/${j.id}/hoja`}
            icono="imprimir"
            tamano="sm"
            aria-label={`Hoja de ruta de ${plate}`}
          >
            Hoja de ruta
          </EnlaceInterno>
        </div>
      )}
      {problemas.length > 0 && (
        <ul className="jornadas__problemas" aria-label={`Problemas de ${plate}`}>
          {problemas.map((p) => (
            <li key={p.codigo} className="a-badge is-er">
              <span className="i i-alert" aria-hidden="true" />
              {p.texto}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
