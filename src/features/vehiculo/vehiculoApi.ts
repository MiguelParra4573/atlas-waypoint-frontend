import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api/http'
import type { MotivoDeAlerta } from '../alertas/alertasApi'

export interface VehicleDetail {
  id: string
  plate: string
  type: string
  /** Nombre del tipo («Camión»); falta si el backend aún no lo envía. */
  typeName?: string | null
  capacityKg: number | null
  status: string
  lastPositionAt: string | null
  lat: number | null
  lon: number | null
  speedKmh: number | null
  /** Límite que rige donde está; falta si el backend no lo envía. */
  speedLimitKmh?: number | null
  /** La geocerca que pone el límite; nula si es el general. */
  speedLimitZone?: string | null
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
  truncated?: boolean
  originalPoints?: number
}

export interface VehicleAlert extends MotivoDeAlerta {
  id: string
  type: string
  severity: string
  status: string
  triggeredAt: string
  resolvedAt: string | null
  ruleId?: string | null
  ruleName?: string | null
}

/** Rango del recorrido en horas hacia atrás desde `hasta`. */
export interface RangoRecorrido {
  horas: number
  hasta: Date
}

/**
 * Con `refrescarCada` se vuelve a pedir mientras la pestaña está visible, y también al volver a
 * ella; en segundo plano no se sondea.
 */
export function useVehicleDetail(
  id: string,
  { staleTime = 0, refrescarCada }: { staleTime?: number; refrescarCada?: number } = {},
) {
  return useQuery<VehicleDetail, Error>({
    queryKey: ['vehiculo', id, 'detalle'],
    queryFn: () => apiFetch<VehicleDetail>(`/vehicles/${id}/detail`),
    staleTime,
    ...(refrescarCada !== undefined && {
      refetchInterval: refrescarCada,
      refetchOnWindowFocus: 'always' as const,
    }),
  })
}

export function useVehicleTrack(id: string, { horas, hasta }: RangoRecorrido) {
  const desde = new Date(hasta.getTime() - horas * 3_600_000)
  const query = new URLSearchParams({ from: desde.toISOString(), to: hasta.toISOString() })
  return useQuery<Track, Error>({
    queryKey: ['vehiculo', id, 'recorrido', horas, hasta.getTime()],
    queryFn: () => apiFetch<Track>(`/vehicles/${id}/track?${query.toString()}`),
  })
}

export function useVehicleAlerts(
  id: string,
  { enabled = true, refrescarCada }: { enabled?: boolean; refrescarCada?: number } = {},
) {
  return useQuery<VehicleAlert[], Error>({
    queryKey: ['vehiculo', id, 'alertas'],
    queryFn: () => apiFetch<VehicleAlert[]>(`/vehicles/${id}/alerts`),
    enabled,
    ...(refrescarCada !== undefined && { refetchInterval: refrescarCada }),
  })
}
