import { useMutation, useQueryClient } from '@tanstack/react-query'
import { esApiError } from '../../../shared/api/problem'
import { CLAVE_JORNADAS } from '../jornadasQueries'
import type { Jornada } from '../types'
import { claveDeJornada } from './jornadaApi'

/** Una escritura: recibe la versión vigente y devuelve la jornada como quedó. */
export type Cambio = (version: number) => Promise<Jornada>

/** Los cambios de una jornada, de uno en uno y siempre con la última versión recibida. */
export function useCambios(id: string) {
  const cliente = useQueryClient()
  const clave = claveDeJornada(id)
  const { mutateAsync, isPending } = useMutation({
    scope: { id: `jornada-${id}` },
    // Sin red debe fallar ya, no quedarse en pausa con el cambio en pantalla.
    networkMode: 'always',
    mutationFn: async (cambio: Cambio) => {
      // Una lectura en camino traería la jornada de antes.
      await cliente.cancelQueries({ queryKey: clave })
      try {
        const nueva = await cambio(cliente.getQueryData<Jornada>(clave)?.version ?? 0)
        cliente.setQueryData(clave, nueva)
        void cliente.invalidateQueries({ queryKey: CLAVE_JORNADAS })
        return nueva
      } catch (error) {
        // Cambió o ya no está: lo que se ve no sirve y hay que volver a leerlo.
        if (esApiError(error) && (error.status === 409 || error.status === 404)) {
          void cliente.invalidateQueries({ queryKey: CLAVE_JORNADAS })
          await cliente.refetchQueries({ queryKey: clave })
        }
        throw error
      }
    },
  })
  return { hacer: mutateAsync, ocupado: isPending }
}
