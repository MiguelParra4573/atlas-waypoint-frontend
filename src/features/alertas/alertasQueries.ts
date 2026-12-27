import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import {
  listarAlertas,
  listarBandeja,
  reconocerAlerta,
  reconocerAlertas,
  TAMANO_TORRE,
  type ConsultaBandeja,
  type VehiculoEnBandeja,
} from './alertasApi'

/** El stream SSE (evento `alert`) mantiene la caché al día; este sondeo es solo la red de seguridad. */
export const REFRESCO_MS = 60_000
const CLAVE = ['alertas'] as const
/** Aparte de `alertas`: el stream reescribe esas claves con la forma de `AlertPage`. */
const CLAVE_BANDEJA = ['bandeja'] as const
export const CLAVE_TOTALES = [...CLAVE_BANDEJA, 'totales'] as const

export function useAlertas(page: number, size: number = TAMANO_TORRE) {
  return useQuery({
    queryKey: [...CLAVE, page, size],
    queryFn: () => listarAlertas(page, size),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESCO_MS,
  })
}

/** La torre, la bandeja y las alertas de cada vehículo (tarjeta y ficha) vuelven a pedirse. */
function invalidarAlertas(cliente: QueryClient) {
  return Promise.all([
    cliente.invalidateQueries({ queryKey: CLAVE }),
    cliente.invalidateQueries({ queryKey: CLAVE_BANDEJA }),
    cliente.invalidateQueries({
      predicate: ({ queryKey }) => queryKey[0] === 'vehiculo' && queryKey[2] === 'alertas',
    }),
  ])
}

export function useReconocerAlerta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: reconocerAlerta,
    onSettled: () => invalidarAlertas(queryClient),
  })
}

export function useBandeja(consulta: ConsultaBandeja) {
  return useQuery({
    queryKey: [...CLAVE_BANDEJA, consulta],
    queryFn: () => listarBandeja(consulta),
    placeholderData: keepPreviousData,
    // Solo mientras la pestaña está a la vista; al volver a ella se pone al día.
    refetchInterval: REFRESCO_MS,
    refetchOnWindowFocus: true,
  })
}

/** Cuántas hay abiertas y sin reconocer en total: la torre solo carga las más recientes. */
export function useTotalesAlertas() {
  const todas = { type: null, severity: null, status: null, q: '', page: 0, size: 1 }
  return useQuery({
    queryKey: CLAVE_TOTALES,
    queryFn: () => listarBandeja(todas),
    refetchInterval: REFRESCO_MS,
  })
}

export function useReconocerVarias() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: reconocerAlertas,
    onSettled: () => invalidarAlertas(queryClient),
  })
}

/** Los ids de un vehículo que todavía se pueden reconocer. */
export function sinReconocer(vehiculo: VehiculoEnBandeja): string[] {
  return vehiculo.alerts.filter((a) => a.status === 'ACTIVE').map((a) => a.id)
}
