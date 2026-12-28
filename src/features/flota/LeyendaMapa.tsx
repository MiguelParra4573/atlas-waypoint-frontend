import { useState } from 'react'
import { MarcaDeZona } from '../../shared/mapa/MarcaDeZona'
import { Boton } from '../../shared/ui/Boton'
import { codigosDe, entradaDe } from '../../shared/ui/catalogo'
import { etiquetaEstadoVehiculo } from '../../shared/ui/etiquetas'
import { CONSULTA_CELULAR, useCoincide } from '../../shared/ui/medios'
import { estiloMarcador } from './listaFlota'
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
  /** Los de baja solo están en el mapa con su filtro. */
  conBajas: boolean
  /** Las geocercas dibujadas; sin ninguna no hay apartado. */
  zonas: {
    propositos: readonly string[]
    visibles: boolean
    mostrar: (visibles: boolean) => void
  }
}

/**
 * Qué significa cada marcador; las cifras por estado están en la franja de la lista. En el celular
 * empieza plegada: desplegada tapa medio mapa.
 */
export function LeyendaMapa({ conBajas, zonas }: Props) {
  const estados: VehicleStatus[] = conBajas ? [...OPERATIVOS, 'DECOMMISSIONED'] : OPERATIVOS
  const celular = useCoincide(CONSULTA_CELULAR)
  const [abierta, setAbierta] = useState(false)
  const contenido = (
    <>
      <p className="a-cap">Estado del vehículo</p>
      <ul>
        {estados.map((s) => (
          <li key={s}>
            <Muestra status={s} conSenal />
            <span>{etiquetaEstadoVehiculo(s)}</span>
          </li>
        ))}
        <li>
          <Muestra status="IDLE" conSenal={false} />
          <span>Sin señal</span>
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
    </>
  )

  return (
    <div className="leyenda" role="group" aria-label="Leyenda del mapa">
      {celular && (
        <Boton
          icono="desplegar"
          tamano="alto"
          className="leyenda__plegar"
          aria-expanded={abierta}
          onClick={() => setAbierta(!abierta)}
        >
          Leyenda
        </Boton>
      )}
      {(!celular || abierta) && contenido}
    </div>
  )
}
