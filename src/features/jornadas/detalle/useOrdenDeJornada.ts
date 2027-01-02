import { useCallback, useMemo } from 'react'
import { useToast } from '../../../shared/ui/useToast'
import type { Jornada } from '../types'
import { guardarOrden } from './jornadaApi'
import { enOrden } from './reglas'
import type { Cambio } from './useCambios'
import { useOrdenDeParadas } from './useOrdenDeParadas'

/** Las paradas como se ven mientras el orden nuevo se guarda, y cómo pedirlo. */
export function useOrdenDeJornada(j: Jornada, hacer: (cambio: Cambio) => Promise<Jornada>) {
  const { avisar } = useToast()
  const guardar = useCallback(
    (stopIds: string[]) => hacer((version) => guardarOrden(j.id, version, stopIds)),
    [hacer, j.id],
  )
  const alFallar = useCallback(
    (error: unknown) => {
      const motivo = error instanceof Error ? error.message : ''
      avisar(`No se guardó el orden. ${motivo}`, 'error')
    },
    [avisar],
  )
  const { pedido, reordenar } = useOrdenDeParadas(j.stops, guardar, alFallar)
  const paradas = useMemo(() => enOrden(j.stops, pedido), [j.stops, pedido])
  return { paradas, reordenar, recalculando: pedido !== null }
}
