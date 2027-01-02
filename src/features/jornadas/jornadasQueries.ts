import { useQuery } from '@tanstack/react-query'
import { listarJornadas } from './jornadasApi'

export const CLAVE_JORNADAS = ['jornadas'] as const
const REFRESCO_MS = 60_000

export function useJornadas(desde: string, hasta: string) {
  // Sin conservar lo anterior: con otra semana a la vista, sus días parecerían vacíos.
  return useQuery({
    queryKey: [...CLAVE_JORNADAS, desde, hasta],
    queryFn: () => listarJornadas(desde, hasta),
    refetchInterval: REFRESCO_MS,
    refetchOnWindowFocus: true,
  })
}
