import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api/http'

/** `KpisResponse` de `GET /kpis`: sin `desde`/`hasta` el backend usa el día operativo. */
export interface Kpis {
  desde: string
  hasta: string
  entregasATiempo: number
  entregasCerradas: number
  kmRecorridos: number
  minutosDetenido: number
  utilizacion: number
  vehiculosEnUso: number
  vehiculosOperativos: number
  calculadoEn: string
}

/** Igual que la caché del backend (30 s): refrescar más seguido no trae cifras nuevas. */
export const REFRESCO_KPIS_MS = 30_000

export function useKpis() {
  return useQuery<Kpis, Error>({
    queryKey: ['kpis'],
    queryFn: () => apiFetch<Kpis>('/kpis'),
    refetchInterval: REFRESCO_KPIS_MS,
  })
}
