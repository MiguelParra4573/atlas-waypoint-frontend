import { CabeceraPagina } from '../../shared/ui/CabeceraPagina'
import { EnlaceInterno } from '../../shared/ui/EnlaceInterno'
import { etiquetaEstadoVehiculo, tonoEstadoVehiculo } from '../../shared/ui/etiquetas'
import { useVolver } from '../../shared/ui/origen'
import { Tacometro } from '../../shared/ui/Tacometro'
import { rutaEnMapa } from '../flota/enlaceMapa'
import { esOperativo, haceCuanto, tieneSenal } from '../flota/listaFlota'
import { useAhora } from '../flota/useAhora'
import { rumboEnPalabras } from './rumbo'
import { conductorDe, entregaDe } from './textos'
import type { VehicleDetail } from './vehiculoApi'

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div>
      <dt className="a-cap">{titulo}</dt>
      <dd>{valor}</dd>
    </div>
  )
}

/** Lo que hay que saber del vehículo ahora mismo, en una franja. */
export function CabeceraFicha({ v }: { v: VehicleDetail }) {
  const ahora = useAhora(5_000)
  const ts = v.lastPositionAt
  const conSenal = ts !== null && tieneSenal({ ts }, ahora)
  // Sin posición, o de baja, la torre no lo pinta: no se ofrece ir.
  const enElMapa = v.lat !== null && v.lon !== null && esOperativo(v)
  // Sin historia a la que volver, la torre, con el vehículo a la vista si está en el mapa.
  const volver = useVolver({
    a: enElMapa ? rutaEnMapa(v.id) : '/flota',
    destino: 'Torre de control',
  })
  return (
    <>
      <CabeceraPagina
        volver={volver}
        titulo={v.plate}
        claseTitulo="a-placa a-placa--grande"
        detalle={v.typeName ?? v.type}
        estado={
          <span className={`a-badge is-${tonoEstadoVehiculo(v.status)}`}>
            {etiquetaEstadoVehiculo(v.status)}
          </span>
        }
        acciones={
          enElMapa && (
            <EnlaceInterno a={rutaEnMapa(v.id)} icono="verEnMapa" variante="primaria" tamano="alto">
              Ver en el mapa
            </EnlaceInterno>
          )
        }
      />
      <div className="ficha__franja a-card">
        <dl className="ficha__datos">
          <Dato titulo="Conductor" valor={conductorDe(v)} />
          <Dato titulo="Entrega actual" valor={entregaDe(v)} />
          <Dato
            titulo="Última señal"
            valor={
              ts === null
                ? 'Sin posiciones'
                : `${haceCuanto(ts, ahora)}${conSenal ? '' : ' · sin señal'}`
            }
          />
          <Dato titulo="Rumbo" valor={rumboEnPalabras(v.headingDeg)} />
          <Dato
            titulo="Carga máxima"
            valor={v.capacityKg === null ? 'Sin registrar' : `${v.capacityKg} kg`}
          />
        </dl>
        <Tacometro velocidad={v.speedKmh} enVivo={conSenal} />
      </div>
    </>
  )
}
