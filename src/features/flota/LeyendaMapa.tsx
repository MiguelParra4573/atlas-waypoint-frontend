import { etiquetaEstadoVehiculo } from '../../shared/ui/etiquetas'
import { estiloMarcador, type FiltroEstado } from './listaFlota'
import type { VehicleStatus } from './types'

const OPERATIVOS: VehicleStatus[] = ['ACTIVE', 'IDLE', 'MAINTENANCE']

function Muestra({ status, conSenal }: { status: VehicleStatus; conSenal: boolean }) {
  const e = estiloMarcador(status, conSenal)
  return (
    <span
      className="leyenda__muestra"
      aria-hidden="true"
      style={{
        background: e.fillColor,
        borderColor: e.color === '#FFFFFF' ? e.fillColor : e.color,
        borderStyle: conSenal ? 'solid' : 'dashed',
      }}
    />
  )
}

interface Props {
  conteos: Record<FiltroEstado, number>
  sinSenal: number
  /** Los de baja solo están en el mapa con su filtro. */
  conBajas: boolean
}

export function LeyendaMapa({ conteos, sinSenal, conBajas }: Props) {
  const estados: VehicleStatus[] = conBajas ? [...OPERATIVOS, 'DECOMMISSIONED'] : OPERATIVOS
  return (
    <div className="leyenda" role="group" aria-label="Leyenda del mapa">
      <p className="a-cap">Estado del vehículo</p>
      <ul>
        {estados.map((s) => (
          <li key={s}>
            <Muestra status={s} conSenal />
            <span>{etiquetaEstadoVehiculo(s)}</span>
            <span className="num muted">{conteos[s]}</span>
          </li>
        ))}
        <li>
          <Muestra status="IDLE" conSenal={false} />
          <span>Sin señal</span>
          <span className="num muted">{sinSenal}</span>
        </li>
      </ul>
    </div>
  )
}
