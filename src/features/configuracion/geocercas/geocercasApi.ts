import { apiFetch } from '../../../shared/api/http'
import { listarTodas, type OpcionesDeCarga } from '../listarTodas'
import type { Vertice } from './editorPoligono'

/** Para qué sirve la zona. Solo describe: no cambia qué se evalúa ni crea alertas. */
export type Proposito = 'DELIVERY' | 'SLOW_ZONE' | 'RISK' | 'DEPOT' | 'OTHER'

/** `GeofenceResponse` del backend. */
export interface Geocerca {
  id: string
  name: string
  polygon: Vertice[]
  /** `null`: rige el límite global de configuración. */
  speedLimitKmh: number | null
  active: boolean
  /** Vigila a toda la flota sin asignaciones por vehículo. */
  fleetWide: boolean
  createdAt: string
  purpose: Proposito
  /** Solo lo trae el listado y en las activas; `null` en lo demás. */
  vehiclesInside: number | null
}

/** Un backend anterior no manda ni el propósito ni la ocupación. */
type GeocercaRecibida = Omit<Geocerca, 'purpose' | 'vehiclesInside'> &
  Partial<Pick<Geocerca, 'purpose' | 'vehiclesInside'>>

function completar(g: GeocercaRecibida): Geocerca {
  const { purpose = 'OTHER', vehiclesInside = null } = g
  return Object.assign(g, { purpose, vehiclesInside })
}

/** `VehicleResponse`, solo lo que usa la asignación. */
export interface VehiculoAsignable {
  id: string
  plate: string
  type: string
  status: string
}

export interface NuevaGeocerca {
  name: string
  polygon: Vertice[]
  speedLimitKmh?: number
  fleetWide: boolean
  purpose: Proposito
}

/** `PUT /geofences/{id}`: un campo nulo conserva el valor actual (el límite nulo no lo borra). */
export interface CambiosGeocerca {
  name: string
  polygon: Vertice[]
  speedLimitKmh: number | null
  fleetWide: boolean
  purpose: Proposito
}

export async function listarGeocercas(opciones?: OpcionesDeCarga): Promise<Geocerca[]> {
  const todas = await listarTodas<GeocercaRecibida>('/geofences', opciones)
  return todas.map(completar)
}

/** La ocupación cambia con la flota: se vuelve a pedir sin insistir. */
export const REFRESCO_OCUPACION_MS = 30_000

export function crearGeocerca(cuerpo: NuevaGeocerca): Promise<Geocerca> {
  return apiFetch<Geocerca>('/geofences', { method: 'POST', json: cuerpo })
}

export function editarGeocerca(id: string, cuerpo: CambiosGeocerca): Promise<Geocerca> {
  return apiFetch<Geocerca>(`/geofences/${id}`, { method: 'PUT', json: cuerpo })
}

export function desactivarGeocerca(id: string): Promise<Geocerca> {
  return apiFetch<Geocerca>(`/geofences/${id}/deactivate`, { method: 'POST' })
}

export function reactivarGeocerca(id: string): Promise<Geocerca> {
  return apiFetch<Geocerca>(`/geofences/${id}/reactivate`, { method: 'POST' })
}

/** Vehículos asignados a la geocerca (vacío si es de toda la flota). */
export function listarAsignados(
  geofenceId: string,
  opciones?: OpcionesDeCarga,
): Promise<VehiculoAsignable[]> {
  return listarTodas<VehiculoAsignable>(`/geofences/${geofenceId}/vehicles`, opciones)
}

export function desasignarGeocerca(vehicleId: string, geofenceId: string): Promise<void> {
  return apiFetch<void>(`/vehicles/${vehicleId}/geofences/${geofenceId}`, { method: 'DELETE' })
}

export function asignarGeocerca(vehicleId: string, geofenceId: string): Promise<void> {
  return apiFetch<void>(`/vehicles/${vehicleId}/geofences/${geofenceId}`, { method: 'PUT' })
}

/** Requiere GESTIONAR_FLOTA; quien no lo tenga no debe llegar a llamarlo. */
export async function listarVehiculosAsignables(
  opciones?: OpcionesDeCarga,
): Promise<VehiculoAsignable[]> {
  const todos = await listarTodas<VehiculoAsignable>('/vehicles', opciones)
  return todos.filter((v) => v.status !== 'DECOMMISSIONED')
}
