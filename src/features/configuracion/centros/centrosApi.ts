import { apiFetch } from '../../../shared/api/http'
import { listarTodas, type OpcionesDeCarga } from '../listarTodas'

export const CLAVE_CENTROS = ['configuracion', 'centros'] as const

/** `DistributionCenterResponse` del backend. */
export interface Centro {
  id: string
  name: string
  lat: number
  lon: number
  address: string | null
  active: boolean
}

export interface DatosCentro {
  name: string
  lat: number
  lon: number
  address: string | null
}

/** Todos los centros, activos e inactivos: el filtro se aplica en pantalla. */
export const listarCentros = (opciones?: OpcionesDeCarga) =>
  listarTodas<Centro>('/distribution-centers?active=all', opciones)

export const crearCentro = (datos: DatosCentro) =>
  apiFetch<Centro>('/distribution-centers', { method: 'POST', json: datos })

export const editarCentro = (id: string, datos: DatosCentro) =>
  apiFetch<Centro>(`/distribution-centers/${id}`, { method: 'PUT', json: datos })

export const cambiarActivoCentro = (id: string, active: boolean) =>
  apiFetch<Centro>(`/distribution-centers/${id}`, { method: 'PATCH', json: { active } })
