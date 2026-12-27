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
    onSettled: () => queryClient.invalidateQueries({ queryKey: CLAVE }),
  })
}

export function contarSinReconocer(alertas: readonly Alert[]): number {
  return alertas.filter((a) => a.status === 'ACTIVE').length
}
