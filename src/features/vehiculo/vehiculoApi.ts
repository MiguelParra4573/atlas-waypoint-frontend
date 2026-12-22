import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api/http'
import { esApiError } from '../../shared/api/problem'

export interface VehicleDetail {
  id: string
  plate: string
  type: string
  capacityKg: number | null
  status: string
  lastPositionAt: string | null
  lat: number | null
  lon: number | null
  speedKmh: number | null
  headingDeg: number | null
  deliveryId: string | null
  deliveryStatus: string | null
  driverId: string | null
  driverName: string | null
}

export interface TrackPoint {
  ts: string
  lat: number
  lon: number
  speedKmh: number | null
  stopped: boolean
}

export interface Track {
  from: string
  to: string
  points: TrackPoint[]
}

export interface VehicleAlert {
  id: string
  type: string
  severity: string
  status: string
  triggeredAt: string
  resolvedAt: string | null
}

/** Rango del recorrido en horas hacia atrás desde `hasta`. */
export interface RangoRecorrido {
  horas: number
  hasta: Date
}

/** No tiene sentido reintentar un 404 ni un 422: la respuesta no va a cambiar. */
function reintentar(intentos: number, error: unknown): boolean {
  if (esApiError(error) && error.status >= 400 && error.status < 500) return false
  return intentos < 2
}

export function useVehicleDetail(id: string) {
  return useQuery({
    queryKey: ['vehiculo', id, 'detalle'],
    queryFn: () => apiFetch<VehicleDetail>(`/vehicles/${id}/detail`),
    retry: reintentar,
  })
}

export function useVehicleTrack(id: string, { horas, hasta }: RangoRecorrido) {
  const desde = new Date(hasta.getTime() - horas * 3_600_000)
  const query = new URLSearchParams({ desde: desde.toISOString(), hasta: hasta.toISOString() })
  return useQuery({
    queryKey: ['vehiculo', id, 'recorrido', horas, hasta.getTime()],
    queryFn: () => apiFetch<Track>(`/vehicles/${id}/track?${query.toString()}`),
    retry: reintentar,
  })
}

export function useVehicleAlerts(id: string) {
  return useQuery({
    queryKey: ['vehiculo', id, 'alertas'],
    queryFn: () => apiFetch<VehicleAlert[]>(`/vehicles/${id}/alerts`),
    retry: reintentar,
  })
}
