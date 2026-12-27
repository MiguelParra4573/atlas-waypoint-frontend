import { esOperativo } from '../flota/listaFlota'
import type { VehiculoEnVivo } from '../flota/types'
import type { Alert } from './alertasApi'
import { porGravedad } from './porGravedad'

export interface AlertaOperativa {
  alerta: Alert
  placa: string
}

export interface ResumenOperativo {
  /** Sin reconocer de vehículos operativos, la más grave primero y luego la más reciente. */
  pendientes: AlertaOperativa[]
  /** Abiertas (reconocidas o no) de vehículos operativos. */
  abiertas: number
  /** Sin reconocer de vehículos que no están en el mapa: no se sabe su placa ni dónde están. */
  sinPosicion: number
}

export function resumirOperativas(
  alertas: readonly Alert[],
  vehiculos: Readonly<Record<string, VehiculoEnVivo>>,
): ResumenOperativo {
  const pendientes: AlertaOperativa[] = []
  let abiertas = 0
  let sinPosicion = 0
  for (const alerta of alertas) {
    const vehiculo = vehiculos[alerta.vehicleId]
    if (!vehiculo) {
      if (alerta.status === 'ACTIVE') sinPosicion += 1
    } else if (esOperativo(vehiculo)) {
      abiertas += 1
      if (alerta.status === 'ACTIVE') pendientes.push({ alerta, placa: vehiculo.plate })
    }
  }
  pendientes.sort((a, b) => porGravedad(a.alerta, b.alerta))
  return { pendientes, abiertas, sinPosicion }
}
