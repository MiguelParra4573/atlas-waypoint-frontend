import { apiFetch } from '../../../shared/api/http'
import { listarTodas } from '../listarTodas'

export type EstadoVehiculo = 'IDLE' | 'ACTIVE' | 'MAINTENANCE' | 'DECOMMISSIONED'

export interface Vehiculo {
  id: string
  plate: string
  type: string
  capacityKg: number | null
  status: EstadoVehiculo
}

export interface DatosVehiculo {
  plate: string
  type: string
  capacityKg: number | null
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

export const listarVehiculos = () => listarTodas<Vehiculo>('/vehicles')

export const crearVehiculo = (datos: DatosVehiculo) =>
  apiFetch<Vehiculo>('/vehicles', { method: 'POST', json: datos })

export const editarVehiculo = (id: string, datos: Omit<DatosVehiculo, 'plate'>) =>
  apiFetch<Vehiculo>(`/vehicles/${id}`, { method: 'PUT', json: datos })

export const cambiarEstadoVehiculo = (id: string, status: EstadoVehiculo) =>
  apiFetch<Vehiculo>(`/vehicles/${id}/status`, { method: 'PATCH', json: { status } })

export const darDeBajaVehiculo = (id: string) =>
  apiFetch<Vehiculo>(`/vehicles/${id}/decommission`, { method: 'POST' })
