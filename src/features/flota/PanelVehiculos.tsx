import { COLOR_POR_ESTADO, type FiltroEstado } from './listaFlota'
import type { VehiculoEnVivo } from './types'

const ESTADOS: FiltroEstado[] = ['TODOS', 'ACTIVE', 'IDLE', 'MAINTENANCE', 'DECOMMISSIONED']

interface Props {
  vehiculos: VehiculoEnVivo[]
  busqueda: string
  estado: FiltroEstado
  onBusqueda: (texto: string) => void
  onEstado: (estado: FiltroEstado) => void
  onSeleccionar: (id: string) => void
}

export function PanelVehiculos({
  vehiculos,
  busqueda,
  estado,
  onBusqueda,
  onEstado,
  onSeleccionar,
}: Props) {
  return (
    <aside style={{ width: 280, overflowY: 'auto', padding: 8 }}>
      <label>
        Buscar placa
        <input value={busqueda} onChange={(e) => onBusqueda(e.target.value)} />
      </label>
      <label>
        Estado
        <select value={estado} onChange={(e) => onEstado(e.target.value as FiltroEstado)}>
          {ESTADOS.map((e) => (
            <option key={e} value={e}>
              {e}
            </option>
          ))}
        </select>
      </label>
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {vehiculos.map((v) => (
          <li key={v.id}>
            <button type="button" onClick={() => onSeleccionar(v.id)}>
              <span style={{ color: COLOR_POR_ESTADO[v.status] }}>●</span> {v.plate}
            </button>
          </li>
        ))}
      </ul>
    </aside>
  )
}
