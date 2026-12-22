import { apiFetch } from '../../../shared/api/http'

/** `DeliveryResponse` del backend. */
export interface Entrega {
  id: string
  vehicleId: string | null
  originLocationId: string | null
  originCenterId?: string | null
  destinationLocationId: string
  plannedStart: string
  plannedEnd: string
  cargoKg: number | null
  status: string
  actualArrivalAt: string | null
}

/**
 * `DeliveryRequest`: el origen es un punto o un centro; la ventana son fechas explícitas
 * (instantes ISO con zona) o una plantilla con su día `YYYY-MM-DD`.
 */
export interface EntregaNueva {
  originLocationId?: string | undefined
  originCenterId?: string | undefined
  destinationLocationId: string | undefined
  plannedStart?: string | undefined
  plannedEnd?: string | undefined
  windowTemplateId?: string | undefined
  date?: string | undefined
  cargoKg: number | undefined
}

/** Lo que se usa de `GET /fleet/snapshot` (permiso VER_OPERACION) para elegir vehículo. */
export interface VehiculoElegible {
  vehicleId: string
  plate: string | null
  status: string | null
}

export const CLAVE_ENTREGAS = ['deliveries'] as const
export const TAMANO_PAGINA_ENTREGAS = 25
export const CLAVE_VEHICULOS_ELEGIBLES = ['fleet', 'snapshot', 'vehiculos'] as const

/** `GET /deliveries/pending`: solo las entregas todavía sin vehículo asignado. */
export async function listarPendientes(): Promise<Entrega[]> {
  const pagina = await apiFetch<{ items: Entrega[] }>('/deliveries/pending?size=200')
  return pagina.items
}

export type EstadoEntrega = 'PENDING' | 'IN_TRANSIT' | 'DELAYED' | 'DELIVERED'

export interface PaginaEntregas {
  items: Entrega[]
  page: number
  size: number
  total: number
}

/** `GET /deliveries?status`: una página de entregas en ese estado, la más reciente primero. */
export function listarPorEstado(status: EstadoEntrega, page: number): Promise<PaginaEntregas> {
  const params = new URLSearchParams({
    status,
    page: String(page),
    size: String(TAMANO_PAGINA_ENTREGAS),
  })
  return apiFetch<PaginaEntregas>(`/deliveries?${params}`)
}

export function crearEntrega(entrega: EntregaNueva): Promise<Entrega> {
  return apiFetch<Entrega>('/deliveries', { method: 'POST', json: entrega })
}

export function asignarVehiculo(id: string, vehicleId: string): Promise<Entrega> {
  return apiFetch<Entrega>(`/deliveries/${id}/vehicle`, { method: 'PUT', json: { vehicleId } })
}

export function listarVehiculosElegibles(): Promise<VehiculoElegible[]> {
  return apiFetch<VehiculoElegible[]>('/fleet/snapshot')
}
