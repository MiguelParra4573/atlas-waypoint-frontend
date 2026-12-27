import { memo } from 'react'
import { Boton } from '../../shared/ui/Boton'
import { useFilasNuevas } from '../../shared/ui/useFilasNuevas'
import { etiquetaEstadoVehiculo, tonoEstadoVehiculo } from '../../shared/ui/etiquetas'
import { haceCuanto, tieneSenal, type FiltroEstado } from './listaFlota'
import { useSeleccionStore } from './seleccionStore'
import type { VehiculoEnVivo } from './types'

const FILTROS: FiltroEstado[] = ['TODOS', 'ACTIVE', 'IDLE', 'MAINTENANCE', 'DECOMMISSIONED']

interface FilaProps {
  vehiculo: VehiculoEnVivo
  /** Antigüedad de la señal, o «Sin señal». */
  senal: string
  restringido: boolean
  /** Acaba de aparecer en la lista. */
  nueva: boolean
  onVerDetalle: (id: string) => void
}

/** Solo se repinta si cambia su vehículo o si se le señala o fija: no con cada cambio de la flota. */
const Fila = memo(function Fila({
  vehiculo: v,
  senal,
  restringido,
  nueva,
  onVerDetalle,
}: FilaProps) {
  const senalado = useSeleccionStore((s) => s.senalado === v.id)
  const fijado = useSeleccionStore((s) => s.fijado?.id === v.id)
  const senalar = useSeleccionStore((s) => s.senalar)
  const ubicar = useSeleccionStore((s) => s.ubicar)
  return (
    <li
      className={nueva ? 'flota__item fila-nueva' : 'flota__item'}
      data-senalado={senalado || undefined}
      data-fijado={fijado || undefined}
      onMouseEnter={() => senalar(v.id)}
      onMouseLeave={() => senalar(null)}
    >
      <button
        type="button"
        className="flota__fila"
        aria-current={fijado || undefined}
        onClick={() => ubicar(v.id)}
        onFocus={() => senalar(v.id)}
        onBlur={() => senalar(null)}
      >
        <span className="flota__linea">
          <span className="flota__identidad">
            <span className="a-placa">{v.plate}</span>
            {restringido && <span className="a-badge is-wa">Pico y placa hoy</span>}
          </span>
          <span className={`a-badge is-${tonoEstadoVehiculo(v.status)}`}>
            {etiquetaEstadoVehiculo(v.status)}
          </span>
        </span>
        <span className="flota__linea muted">
          <span>{senal}</span>
          <span className="num">{v.speedKmh !== null ? `${v.speedKmh} km/h` : '—'}</span>
        </span>
      </button>
      <Boton
        icono="revisar"
        className="flota__detalle"
        aria-label={`Ver detalle de ${v.plate}`}
        onClick={() => onVerDetalle(v.id)}
      />
    </li>
  )
})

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
  onVerDetalle: (id: string) => void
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
  onVerDetalle,
}: Props) {
  // Sin flota todavía no hay carga inicial con la que comparar.
  const nuevas = useFilasNuevas(conteos.TODOS === 0 ? null : vehiculos.map((v) => v.id))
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
      <ul className="flota__lista" tabIndex={-1} aria-label="Vehículos">
        {vehiculos.map((v) => (
          <Fila
            key={v.id}
            vehiculo={v}
            senal={tieneSenal(v, ahora) ? haceCuanto(v.ts, ahora) : 'Sin señal'}
            restringido={restringidosHoy.has(v.id)}
            nueva={nuevas.has(v.id)}
            onVerDetalle={onVerDetalle}
          />
        ))}
      </ul>
    </aside>
  )
}
