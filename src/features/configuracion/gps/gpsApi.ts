import { apiFetch } from '../../../shared/api/http'
import { listarTodas } from '../listarTodas'

export const CLAVE_GPS = ['configuracion', 'gps'] as const

/** `GpsDeviceResponse`. */
export interface Dispositivo {
  id: string
  imei: string
  model: string
  vehicleId: string | null
  active: boolean
}

export interface DatosDispositivo {
  imei: string
  model: string
}

export const listarDispositivos = () => listarTodas<Dispositivo>('/gps-devices?active=all')

export const crearDispositivo = (datos: DatosDispositivo) =>
  apiFetch<Dispositivo>('/gps-devices', { method: 'POST', json: datos })

export const editarDispositivo = (id: string, datos: DatosDispositivo) =>
  apiFetch<Dispositivo>(`/gps-devices/${id}`, { method: 'PUT', json: datos })

/** La baja libera el vehículo asignado. */
export const cambiarActivoDispositivo = (id: string, active: boolean) =>
  apiFetch<Dispositivo>(`/gps-devices/${id}`, { method: 'PATCH', json: { active } })

export const asignarDispositivo = (id: string, vehicleId: string) =>
  apiFetch<Dispositivo>(`/gps-devices/${id}/vehicle`, { method: 'PUT', json: { vehicleId } })

export const liberarDispositivo = (id: string) =>
  apiFetch<void>(`/gps-devices/${id}/vehicle`, { method: 'DELETE' })
