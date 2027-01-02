import { useCallback } from 'react'
import { useToast } from '../../../shared/ui/useToast'
import type { Jornada } from '../types'
import type { Cambio } from './useCambios'

/** Un cambio pedido desde un botón: lo que salga mal se dice en un aviso. */
export function useEjecutar(hacer: (cambio: Cambio) => Promise<Jornada>) {
  const { avisar } = useToast()
  return useCallback(
    async (cambio: Cambio, exito?: string): Promise<Jornada | null> => {
      try {
        const nueva = await hacer(cambio)
        if (exito) avisar(exito)
        return nueva
      } catch (error) {
        avisar(error instanceof Error ? error.message : 'No pudimos guardar el cambio.', 'error')
        return null
      }
    },
    [hacer, avisar],
  )
}
