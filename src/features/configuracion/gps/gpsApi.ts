import { apiFetch } from '../../../shared/api/http'
import { API_URL } from '../../../shared/api/config'
import { listarTodas } from '../listarTodas'

export const CLAVE_GPS = ['configuracion', 'gps'] as const

export interface UltimaSenal {
  /** Hora de recepción en el servidor. */
  receivedAt: string
  source: 'CELULAR' | 'TRACCAR'
}

export type MotivoRechazo =
  | 'SIN_VEHICULO'
  | 'TOKEN_INVALIDO'
  | 'LECTURA_INVALIDA'
  | 'DEMASIADAS_LECTURAS'
  | 'DISPOSITIVO_DE_BAJA'

export interface Rechazo {
  /** Hora de recepción en el servidor. */
  at: string
  reason: MotivoRechazo
}

/** Lo que el servidor sabe de las señales de un dispositivo. */
export interface EstadoSenal {
  lastSignal: UltimaSenal | null
  lastRejection: Rechazo | null
}

/** `GpsDeviceResponse`. */
export interface Dispositivo extends EstadoSenal {
  id: string
  imei: string
  model: string
  vehicleId: string | null
  active: boolean
  tieneToken: boolean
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

/** Genera el token de ingesta; se devuelve una sola vez y regenerar invalida el anterior. */
export const generarTokenDispositivo = (id: string) =>
  apiFetch<{ token: string }>(`/gps-devices/${id}/token`, { method: 'POST' })

/** URL del servidor para Traccar Client (protocolo OsmAnd). */
export const urlTraccar = (token: string) =>
  `${API_URL}/ingesta/osmand?token=${encodeURIComponent(token)}`
