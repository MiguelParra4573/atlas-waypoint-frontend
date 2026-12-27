import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { listarAlertas, reconocerAlerta, TAMANO_TORRE, type Alert } from './alertasApi'

/** El stream SSE (evento `alert`) mantiene la caché al día; este sondeo es solo la red de seguridad. */
export const REFRESCO_MS = 60_000
const CLAVE = ['alertas'] as const

export function useAlertas(page: number, size: number = TAMANO_TORRE) {
  return useQuery({
    queryKey: [...CLAVE, page, size],
    queryFn: () => listarAlertas(page, size),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESCO_MS,
  })
}

export function useReconocerAlerta() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: reconocerAlerta,
    // También las del vehículo, que muestran la tarjeta y la ficha.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: CLAVE }),
        queryClient.invalidateQueries({
          predicate: ({ queryKey }) => queryKey[0] === 'vehiculo' && queryKey[2] === 'alertas',
        }),
      ]),
  })
}

export function contarSinReconocer(alertas: readonly Alert[]): number {
  return alertas.filter((a) => a.status === 'ACTIVE').length
}
