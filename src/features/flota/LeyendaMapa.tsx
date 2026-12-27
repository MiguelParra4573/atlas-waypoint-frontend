import { MarcaDeZona } from '../../shared/mapa/MarcaDeZona'
import { codigosDe, entradaDe } from '../../shared/ui/catalogo'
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
  /** Las geocercas dibujadas; sin ninguna no hay apartado. */
  zonas: {
    propositos: readonly string[]
    visibles: boolean
    mostrar: (visibles: boolean) => void
  }
}

export function LeyendaMapa({ conteos, sinSenal, conBajas, zonas }: Props) {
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
      {zonas.propositos.length > 0 && (
        <div className="leyenda__zonas">
          <label className="a-casilla">
            <input
              type="checkbox"
              checked={zonas.visibles}
              onChange={(e) => zonas.mostrar(e.target.checked)}
            />
            Zonas en el mapa
          </label>
          {zonas.visibles && (
            <ul className="zona-leyenda">
              {codigosDe('proposito')
                .filter((codigo) => zonas.propositos.includes(codigo))
                .map((codigo) => (
                  <li key={codigo}>
                    <MarcaDeZona proposito={codigo} />
                    <span>{entradaDe('proposito', codigo).etiqueta}</span>
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
