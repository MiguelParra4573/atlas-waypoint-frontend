import { apiFetch } from '../../../shared/api/http'

export const CLAVE_PUNTOS = ['locations'] as const

/** `LocationResponse` del backend. El listado solo trae los puntos activos. */
export interface PuntoDeEntrega {
  id: string
  name: string
  lat: number
  lon: number
  radiusM: number
  active: boolean
}

interface Pagina<T> {
  items: T[]
  page: number
  size: number
  total: number
}

/** `LocationRequest`: sin `radiusM` el backend aplica su radio por defecto. */
export interface PuntoNuevo {
  name: string
  lat: number | undefined
  lon: number | undefined
  radiusM: number | undefined
}

export async function listarPuntos(): Promise<PuntoDeEntrega[]> {
  const pagina = await apiFetch<Pagina<PuntoDeEntrega>>('/locations?size=200')
  return pagina.items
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
