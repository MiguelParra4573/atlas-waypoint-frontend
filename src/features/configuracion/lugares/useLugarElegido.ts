import { useCallback, useState } from 'react'
import type { Lugar } from './lugaresApi'

/** Un objeto nuevo en cada elección: repetir el mismo lugar vuelve a acercar el mapa. */
export interface LugarElegido {
  lugar: Lugar
}

export function useLugarElegido() {
  const [elegido, setElegido] = useState<LugarElegido | null>(null)
  const elegir = useCallback((lugar: Lugar | null) => setElegido(lugar && { lugar }), [])
  return [elegido, elegir] as const
}
