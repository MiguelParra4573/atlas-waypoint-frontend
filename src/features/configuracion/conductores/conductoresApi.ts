import { apiFetch } from '../../../shared/api/http'
import { listarTodas } from '../listarTodas'

export interface Conductor {
  id: string
  fullName: string
  document: string | null
  active: boolean
  /** Vehículo asignado; `null` sin vehículo. */
  vehicleId?: string | null
  plate?: string | null
}

export interface DatosConductor {
  fullName: string
  document: string | null
}

export const listarConductores = () => listarTodas<Conductor>('/drivers')

export const crearConductor = (datos: DatosConductor) =>
  apiFetch<Conductor>('/drivers', { method: 'POST', json: datos })

export const editarConductor = (id: string, datos: DatosConductor) =>
  apiFetch<Conductor>(`/drivers/${id}`, { method: 'PUT', json: datos })

export const desactivarConductor = (id: string) =>
  apiFetch<Conductor>(`/drivers/${id}/deactivate`, { method: 'POST' })

export const reactivarConductor = (id: string) =>
  apiFetch<Conductor>(`/drivers/${id}/reactivate`, { method: 'POST' })

export const asignarVehiculo = (id: string, vehicleId: string) =>
  apiFetch<unknown>(`/drivers/${id}/vehicle`, { method: 'PUT', json: { vehicleId } })

export const liberarVehiculo = (id: string) =>
  apiFetch<unknown>(`/drivers/${id}/release`, { method: 'POST' })
