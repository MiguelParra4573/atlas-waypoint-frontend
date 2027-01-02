import { apiFetch } from '../../../shared/api/http'

/** Una fila tal como viaja: lo que no se pudo leer va como está escrito y el servidor lo marca. */
export interface FilaEnviada {
  date: string
  plate: string
  code: string
  recipient: string
  address: string
  cargoKg: string
  windowStart?: string
  windowEnd?: string
  lat?: number
  lon?: number
}

export interface Lista {
  centerId: string
  rows: FilaEnviada[]
}

export interface Lugar {
  lat: number
  lon: number
  text: string
}

export type EstadoFila = 'OK' | 'ERROR' | 'UNRESOLVED'

export interface ResultadoFila {
  /** Posición en la lista enviada, desde 0. */
  index: number
  status: EstadoFila
  errors: { field: string; message: string }[]
  location?: Lugar | null
  candidates?: Lugar[]
}

export interface CargaVehiculo {
  plate: string
  date: string
  totalKg: number
  capacityKg?: number | null
  excessKg: number
  /** El borrador de ese vehículo y día al que se sumará la lista. */
  existingWorkdayId?: string | null
}

export interface Revision {
  rows: ResultadoFila[]
  vehicles: CargaVehiculo[]
}

/** Revisa la lista sin guardar nada (P23, etapa 1). */
export const revisarLista = (lista: Lista) =>
  apiFetch<Revision>('/workdays/preview', { method: 'POST', json: lista })

/** Guarda un borrador por vehículo y día, todo o nada (P23, etapa 3). */
export const guardarBorrador = (lista: Lista) =>
  apiFetch<unknown>('/workdays/bulk', { method: 'POST', json: lista })
