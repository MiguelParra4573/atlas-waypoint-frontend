import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { listarAlertas, reconocerAlerta, type Alert } from './alertasApi'

/** Las alertas aún no llegan por el stream SSE (G-WPT-023): se consulta cada 10 s. */
export const REFRESCO_MS = 10_000
const CLAVE = ['alertas'] as const

export function useAlertas(page: number) {
  return useQuery({
    queryKey: [...CLAVE, page],
    queryFn: () => listarAlertas(page),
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
