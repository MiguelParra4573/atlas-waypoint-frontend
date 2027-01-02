import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Jornada } from '../types'
import { claveDeJornada, obtenerJornada } from './jornadaApi'

const REFRESCO_MS = 60_000

export function useJornada(id: string) {
  const cliente = useQueryClient()
  return useQuery({
    queryKey: claveDeJornada(id),
    queryFn: async () => {
      const recibida = await obtenerJornada(id)
      // Una lectura que salió antes de un cambio no debe pisar la versión que ya tenemos.
      const actual = cliente.getQueryData<Jornada>(claveDeJornada(id))
      return actual && actual.version > recibida.version ? actual : recibida
    },
    refetchInterval: REFRESCO_MS,
    refetchOnWindowFocus: true,
  })
}
