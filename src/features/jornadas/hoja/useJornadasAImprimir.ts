import { useQueries } from '@tanstack/react-query'
import { useState } from 'react'
import { conLimite } from '../../../shared/api/http'
import { claveDeJornada, obtenerJornada } from '../detalle/jornadaApi'
import type { ResumenJornada } from '../types'
import { porTurnos } from './turnos'

export const A_LA_VEZ = 4

/** Las jornadas completas de esas rutas, pidiéndolas de pocas en pocas. */
export function useJornadasAImprimir(rutas: ResumenJornada[]) {
  const [enTurno] = useState(() => porTurnos(A_LA_VEZ))
  const consultas = useQueries({
    queries: rutas.map((r) => ({
      queryKey: claveDeJornada(r.id),
      // El tope corre desde que le toca el turno, no mientras espera.
      queryFn: () => enTurno(() => conLimite((senal) => obtenerJornada(r.id, senal))),
      refetchOnWindowFocus: false,
    })),
  })
  const fallidas = rutas.filter((_, i) => consultas[i]?.isError)
  return {
    jornadas: consultas.flatMap((c) => c.data ?? []),
    terminadas: consultas.every((c) => c.isFetchedAfterMount && !c.isFetching),
    fallidas,
    reintentar: () => consultas.forEach((c) => void (c.isError && c.refetch())),
  }
}
