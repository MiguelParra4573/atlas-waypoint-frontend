import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api/http'
import type { FranjaPico } from '../../shared/picoYPlaca'

/** `GET /fleet/pico-y-placa`: quién tiene restricción un día, o por qué no la hay. */
export interface AvisoPicoYPlaca {
  /** `YYYY-MM-DD`. */
  date: string
  enabled: boolean
  applies: boolean
  reason: 'WEEKEND_OR_FREE_DAY' | 'HOLIDAY' | 'SUSPENSION' | 'DISABLED' | null
  holidayName: string | null
  digits: number[]
  timeRanges: FranjaPico[]
  vehicles: { id: string; plate: string }[]
}

/** Prefijo común: invalidarlo tras cambiar la regla, los feriados o un vehículo. */
export const CLAVE_AVISO_PICO = ['pico-y-placa', 'aviso'] as const

export const REFRESCO_AVISO_MS = 5 * 60_000

export function useAvisoPicoYPlaca(fecha: string) {
  return useQuery({
    queryKey: [...CLAVE_AVISO_PICO, fecha],
    queryFn: () => apiFetch<AvisoPicoYPlaca>(`/fleet/pico-y-placa?date=${fecha}`),
    refetchInterval: REFRESCO_AVISO_MS,
  })
}
