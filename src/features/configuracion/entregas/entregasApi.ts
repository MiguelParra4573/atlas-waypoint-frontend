import { apiFetch } from '../../../shared/api/http'
import { sumarDias } from '../../../shared/tiempo'
import { instanteQuito } from '../auditoria/auditoriaApi'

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
  /** Solo en las `NOT_DELIVERED`. */
  failureReason?: MotivoNoEntrega | null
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

/** `GET /deliveries/assignable-vehicles`: los operativos, hayan reportado posición o no. */
export interface VehiculoAsignable {
  id: string
  plate: string
  type: string
  typeName: string
  status: string
  capacityKg: number | null
  /** Falso si la asignación lo rechazaría por su estado. */
  acceptsDeliveries: boolean
}

export const CLAVE_ENTREGAS = ['deliveries'] as const

export type EstadoEntrega = 'PENDING' | 'IN_TRANSIT' | 'DELAYED' | 'DELIVERED' | 'NOT_DELIVERED'

export type MotivoNoEntrega =
  'RECIPIENT_ABSENT' | 'WRONG_ADDRESS' | 'REJECTED' | 'DAMAGED' | 'NO_TIME' | 'NOT_LOADED'

export interface PaginaEntregas {
  items: Entrega[]
  page: number
  size: number
  total: number
}

export interface ConsultaEntregas {
  /** `null`: la vista de cada día, las que no tienen vehículo. `todas`: sin restricción. */
  estado: EstadoEntrega | 'todas' | null
  q: string | null
  vehiculo: string | null
  /** El id de un punto o, con `c:` delante, el de un centro. */
  origen: string | null
  destino: string | null
  /** Días `YYYY-MM-DD` de Quito, incluidos. */
  desde: string | null
  hasta: string | null
  page: number
  size: number
}

const PREFIJO_CENTRO = 'c:'
export const origenDeCentro = (id: string) => `${PREFIJO_CENTRO}${id}`

/** `GET /deliveries`: el servidor filtra, ordena y pagina. */
export function consultarEntregas(c: ConsultaEntregas): Promise<PaginaEntregas> {
  const params = new URLSearchParams()
  if (c.estado === null && !c.vehiculo) {
    // Lo que falta por asignar, lo más antiguo primero.
    params.set('unassigned', 'true')
    params.set('order', 'asc')
  } else if (c.estado && c.estado !== 'todas') {
    params.set('status', c.estado)
  }
  if (c.q) params.set('q', c.q)
  if (c.vehiculo) params.set('vehicleId', c.vehiculo)
  if (c.origen) {
    if (c.origen.startsWith(PREFIJO_CENTRO)) {
      params.set('originCenterId', c.origen.slice(PREFIJO_CENTRO.length))
    } else params.set('originLocationId', c.origen)
  }
  if (c.destino) params.set('destinationLocationId', c.destino)
  if (c.desde) params.set('desde', instanteQuito(c.desde, false))
  // El servidor excluye `hasta`: es el comienzo del día siguiente.
  if (c.hasta) params.set('hasta', instanteQuito(sumarDias(c.hasta, 1), false))
  params.set('page', String(c.page))
  params.set('size', String(c.size))
  return apiFetch<PaginaEntregas>(`/deliveries?${params}`)
}

export function crearEntrega(entrega: EntregaNueva): Promise<Entrega> {
  return apiFetch<Entrega>('/deliveries', { method: 'POST', json: entrega })
}

export function asignarVehiculo(id: string, vehicleId: string): Promise<Entrega> {
  return apiFetch<Entrega>(`/deliveries/${id}/vehicle`, { method: 'PUT', json: { vehicleId } })
}

export function listarVehiculosAsignables(): Promise<VehiculoAsignable[]> {
  return apiFetch<VehiculoAsignable[]>('/deliveries/assignable-vehicles')
}
