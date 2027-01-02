import { useCallback } from 'react'
import { diaSemana, fechaLegible, horaCorta } from '../../../shared/tiempo'
import { totalDePaquetes } from '../detalle/reglas'
import { enKilos } from '../problemas'
import type { Jornada } from '../types'
import { paradasEnCarga } from './carga'
import { claveDeMapa } from './claveDeMapa'
import { HojaMapa } from './HojaMapa'
import { OrdenDeCarga } from './OrdenDeCarga'
import { ParadasDeHoja } from './ParadasDeHoja'

const fechaEnPalabras = (fecha: string) =>
  `${diaSemana(fecha)} ${fechaLegible(fecha)}`.replace(/^./, (l) => l.toUpperCase())

function Datos({ jornada: j }: { jornada: Jornada }) {
  const regreso = j.route.plannedReturnAt
  const datos = [
    ['Centro', j.center.name],
    ['Salida', horaCorta(j.departureAt)],
    ['Regreso previsto', regreso ? horaCorta(regreso) : 'Sin calcular'],
    ['Hora límite', horaCorta(j.returnLimitAt)],
    ['Paradas', String(j.stops.length)],
    ['Paquetes', String(totalDePaquetes(j.stops))],
    ['Carga', enKilos(j.totalKg)],
  ]
  return (
    <dl className="hoja__datos">
      <div className="hoja__conductor">
        <dt>Conductor</dt>
        <dd>{j.driverName ?? <span className="hoja__linea" aria-label="Para escribirlo" />}</dd>
      </div>
      {datos.map(([nombre, valor]) => (
        <div key={nombre}>
          <dt>{nombre}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
  )
}

interface Props {
  jornada: Jornada
  vencida: boolean
  onMapaCargado: (clave: string) => void
}

/** La hoja de papel de una ruta. Se lleva en la calle: se basta sola y en blanco y negro. */
export function Hoja({ jornada: j, vencida, onMapaCargado }: Props) {
  const clave = claveDeMapa(j)
  const cargado = useCallback(() => onMapaCargado(clave), [onMapaCargado, clave])
  return (
    <article className="hoja" aria-label={`Hoja de ruta de ${j.vehicle.plate}`}>
      {/* Una tabla porque su encabezado es lo único que el navegador repite en cada página. */}
      <table role="presentation">
        <thead>
          <tr>
            <th>
              <div className="hoja__cabecera">
                <h1>{j.vehicle.plate}</h1>
                <p>
                  <strong>Hoja de ruta</strong>
                  <br />
                  {fechaEnPalabras(j.date)}
                </p>
              </div>
              {j.status === 'DRAFT' && <p className="hoja__borrador">BORRADOR: puede cambiar</p>}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <Datos jornada={j} />
              <HojaMapa key={clave} jornada={j} vencida={vencida} onCargado={cargado} />
              <OrdenDeCarga paradas={paradasEnCarga(j)} />
              <ParadasDeHoja paradas={j.stops} />
            </td>
          </tr>
        </tbody>
      </table>
    </article>
  )
}
