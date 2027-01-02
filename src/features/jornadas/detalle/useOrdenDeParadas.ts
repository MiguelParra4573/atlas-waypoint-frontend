import { useCallback, useEffect, useRef, useState } from 'react'
import type { Jornada } from '../types'
import { mismoOrden } from './reglas'

/** Lo que se espera por si viene otro paso antes de guardar. */
export const ESPERA_ORDEN_MS = 700

/**
 * El orden pedido y todavía no guardado. Se ve al momento, los pasos seguidos salen en una sola
 * petición y lo movido mientras viaja otra sale después. Si falla, se olvida.
 */
export function useOrdenDeParadas(
  paradas: Jornada['stops'],
  guardar: (stopIds: string[]) => Promise<Jornada>,
  alFallar: (error: unknown) => void,
) {
  const [pedido, setPedido] = useState<string[] | null>(null)
  const pendiente = useRef<string[] | null>(null)
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined)
  const enVuelo = useRef(false)
  const delServidor = useRef<string[]>([])
  useEffect(() => {
    delServidor.current = paradas.map((p) => p.id)
  }, [paradas])

  const olvidar = useCallback(() => {
    pendiente.current = null
    setPedido(null)
  }, [])

  const enviar = useCallback(async () => {
    clearTimeout(espera.current)
    espera.current = undefined
    if (enVuelo.current) return
    enVuelo.current = true
    try {
      // Si al volver hay otro orden y ya no se está moviendo, sale enseguida.
      while (pendiente.current && espera.current === undefined) {
        const ids: string[] = pendiente.current
        if (!mismoOrden(ids, delServidor.current)) {
          // oxlint-disable-next-line no-await-in-loop -- de uno en uno es justo lo que se busca
          delServidor.current = (await guardar(ids)).stops.map((p) => p.id)
        }
        if (pendiente.current === ids) olvidar()
      }
    } catch (error) {
      clearTimeout(espera.current)
      olvidar()
      alFallar(error)
    } finally {
      enVuelo.current = false
    }
  }, [guardar, alFallar, olvidar])

  const reordenar = useCallback(
    (ids: string[]) => {
      pendiente.current = ids
      setPedido(ids)
      clearTimeout(espera.current)
      espera.current = setTimeout(() => void enviar(), ESPERA_ORDEN_MS)
    },
    [enviar],
  )

  // Al salir de la pantalla no se espera: lo movido se guarda ya.
  useEffect(
    () => () => {
      if (espera.current !== undefined) void enviar()
    },
    [enviar],
  )

  // Cerrar o recargar con algo sin guardar lo pregunta el navegador.
  const sinGuardar = pedido !== null
  useEffect(() => {
    if (!sinGuardar) return
    const alSalir = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', alSalir)
    return () => window.removeEventListener('beforeunload', alSalir)
  }, [sinGuardar])

  return { pedido, reordenar }
}
