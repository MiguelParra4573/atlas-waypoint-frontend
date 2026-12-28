import { apiFetch } from '../../../shared/api/http'
import { listarTodas, type OpcionesDeCarga } from '../listarTodas'

export type EstadoVehiculo = 'IDLE' | 'ACTIVE' | 'MAINTENANCE' | 'DECOMMISSIONED'

/** Vehículo sin pico y placa; `validUntil` (`YYYY-MM-DD`) es el último día, incluido. */
export interface ExencionPicoPlaca {
  reason: string
  validUntil: string | null
}

export interface Vehiculo {
  id: string
  plate: string
  type: string
  capacityKg: number | null
  status: EstadoVehiculo
  picoPlacaExemption: ExencionPicoPlaca | null
}

export interface DatosVehiculo {
  plate: string
  type: string
  capacityKg: number | null
  /** Siempre explícita: en la edición, `null` quita la exención. */
  picoPlacaExemption: ExencionPicoPlaca | null
}

/** Transiciones que permite `VehicleStatus.puedePasarA` del backend (la baja va aparte). */
const TRANSICIONES: Record<EstadoVehiculo, EstadoVehiculo[]> = {
  IDLE: ['ACTIVE', 'MAINTENANCE'],
  ACTIVE: ['IDLE', 'MAINTENANCE'],
  MAINTENANCE: ['IDLE'],
  DECOMMISSIONED: [],
}

export function transicionesDe(estado: EstadoVehiculo): EstadoVehiculo[] {
  return TRANSICIONES[estado]
}

/** Solo IDLE y MAINTENANCE pueden retirarse; un vehículo ACTIVE tiene entregas en curso. */
export function puedeDarseDeBaja(estado: EstadoVehiculo): boolean {
  return estado === 'IDLE' || estado === 'MAINTENANCE'
}

export const listarVehiculos = (opciones?: OpcionesDeCarga) =>
  listarTodas<Vehiculo>('/vehicles', opciones)

export const crearVehiculo = (datos: DatosVehiculo) =>
  apiFetch<Vehiculo>('/vehicles', { method: 'POST', json: datos })

export interface ConsultaVehiculos {
  /** Sin estado el backend devuelve los operativos (sin retirados). */
  status?: EstadoVehiculo
  q?: string
  type?: string
  /** Con una exención de pico y placa vigente hoy, o sin ella. */
  picoPlacaExempt?: boolean
  page: number
  size: number
}

export interface PaginaVehiculos {
  items: Vehiculo[]
  page: number
  size: number
  total: number
}

/** Una página filtrada en el servidor, ordenada por placa. */
export function consultarVehiculos({
  status,
  q,
  type,
  picoPlacaExempt,
  page,
  size,
}: ConsultaVehiculos) {
  const params = new URLSearchParams({ page: String(page), size: String(size) })
  if (status) params.set('status', status)
  if (q?.trim()) params.set('q', q.trim())
  if (type) params.set('type', type)
  if (picoPlacaExempt !== undefined) params.set('picoPlacaExempt', String(picoPlacaExempt))
  return apiFetch<PaginaVehiculos>(`/vehicles?${params}`)
}

/** La placa es opcional: si no cambió no se envía y el backend la conserva. */
export const editarVehiculo = (id: string, datos: Partial<DatosVehiculo>) =>
  apiFetch<Vehiculo>(`/vehicles/${id}`, { method: 'PUT', json: datos })

export const cambiarEstadoVehiculo = (id: string, status: EstadoVehiculo) =>
  apiFetch<Vehiculo>(`/vehicles/${id}/status`, { method: 'PATCH', json: { status } })

export const darDeBajaVehiculo = (id: string) =>
  apiFetch<Vehiculo>(`/vehicles/${id}/decommission`, { method: 'POST' })
