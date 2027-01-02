import { useQuery } from '@tanstack/react-query'
import { listarJornadas, pedirAvisos } from './jornadasApi'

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

const REFRESCO_AVISOS_MS = 5 * 60_000

export function useAvisos(activa: boolean) {
  return useQuery({
    // Bajo la clave de las jornadas: lo que las cambia invalida también los avisos.
    queryKey: [...CLAVE_JORNADAS, 'avisos'],
    queryFn: pedirAvisos,
    refetchInterval: REFRESCO_AVISOS_MS,
    enabled: activa,
  })
}
