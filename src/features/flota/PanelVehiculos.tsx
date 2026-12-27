import { etiquetaEstadoVehiculo, tonoEstadoVehiculo } from '../../shared/ui/etiquetas'
import { haceCuanto, tieneSenal, type FiltroEstado } from './listaFlota'
import type { VehiculoEnVivo } from './types'

const FILTROS: FiltroEstado[] = ['TODOS', 'ACTIVE', 'IDLE', 'MAINTENANCE', 'DECOMMISSIONED']

interface Props {
  vehiculos: VehiculoEnVivo[]
  /** Vehículos por estado en toda la flota, sin aplicar la búsqueda. */
  conteos: Record<FiltroEstado, number>
  busqueda: string
  estado: FiltroEstado
  ahora: number
  /** Vehículos con pico y placa hoy, por id. */
  restringidosHoy: ReadonlySet<string>
  onBusqueda: (texto: string) => void
  onEstado: (estado: FiltroEstado) => void
  onSeleccionar: (id: string) => void
}

export function PanelVehiculos({
  vehiculos,
  conteos,
  busqueda,
  estado,
  ahora,
  restringidosHoy,
  onBusqueda,
  onEstado,
  onSeleccionar,
}: Props) {
  return (
    <aside className="flota">
      <header className="flota__cab">
        <h2 className="a-h2">Flota</h2>
        <span className="muted num">{conteos.TODOS} vehículos</span>
      </header>
      <div className="a-search">
        <span className="i i-search" aria-hidden="true" />
        <input
          className="a-input"
          type="search"
          placeholder="Buscar placa"
          aria-label="Buscar placa"
          value={busqueda}
          onChange={(e) => onBusqueda(e.target.value)}
        />
      </div>
      <div className="flota__chips" role="group" aria-label="Filtrar por estado">
        {FILTROS.map((f) => (
          <button
            key={f}
            type="button"
            className="a-chip"
            aria-pressed={estado === f}
            onClick={() => onEstado(f)}
          >
            {f === 'TODOS' ? 'Todos' : etiquetaEstadoVehiculo(f)}{' '}
            <span className="n">{conteos[f]}</span>
          </button>
        ))}
      </div>
      <ul className="flota__lista">
        {vehiculos.map((v) => {
          const conSenal = tieneSenal(v, ahora)
          return (
            <li key={v.id}>
              <button type="button" className="flota__fila" onClick={() => onSeleccionar(v.id)}>
                <span className="flota__linea">
                  <span className="flota__identidad">
                    <span className="flota__placa mono">{v.plate}</span>
                    {restringidosHoy.has(v.id) && (
                      <span className="a-badge is-wa">Pico y placa hoy</span>
                    )}
                  </span>
                  <span className={`a-badge is-${tonoEstadoVehiculo(v.status)}`}>
                    {etiquetaEstadoVehiculo(v.status)}
                  </span>
                </span>
                <span className="flota__linea muted">
                  <span>{conSenal ? haceCuanto(v.ts, ahora) : 'Sin señal'}</span>
                  <span className="num">{v.speedKmh !== null ? `${v.speedKmh} km/h` : '—'}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
