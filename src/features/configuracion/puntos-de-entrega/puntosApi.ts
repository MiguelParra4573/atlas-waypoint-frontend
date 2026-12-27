import { apiFetch } from '../../../shared/api/http'
import { listarTodas, type OpcionesDeCarga } from '../listarTodas'

export const CLAVE_PUNTOS = ['locations'] as const

/** `LocationResponse` del backend. Sin filtro el listado solo trae los puntos activos. */
export interface PuntoDeEntrega {
  id: string
  name: string
  lat: number
  lon: number
  radiusM: number
  active: boolean
}

/** `LocationRequest`: sin `radiusM` el backend aplica su radio por defecto. */
export interface PuntoNuevo {
  name: string
  lat: number | undefined
  lon: number | undefined
  radiusM: number | undefined
}

/** `active` del backend: `true` (defecto), `false` o `all`. */
export type EstadoPuntos = 'true' | 'false' | 'all'

export function listarPuntos(
  active: EstadoPuntos = 'true',
  opciones?: OpcionesDeCarga,
): Promise<PuntoDeEntrega[]> {
  return listarTodas<PuntoDeEntrega>(`/locations?active=${active}`, opciones)
}

export function crearPunto(punto: PuntoNuevo): Promise<PuntoDeEntrega> {
  return apiFetch<PuntoDeEntrega>('/locations', { method: 'POST', json: punto })
}

export function desactivarPunto(id: string): Promise<PuntoDeEntrega> {
  return apiFetch<PuntoDeEntrega>(`/locations/${id}/deactivate`, { method: 'POST' })
}

/** 409 si alguna entrega usa el punto: en ese caso solo se puede desactivar. */
export function borrarPunto(id: string): Promise<void> {
  return apiFetch<void>(`/locations/${id}`, { method: 'DELETE' })
}
