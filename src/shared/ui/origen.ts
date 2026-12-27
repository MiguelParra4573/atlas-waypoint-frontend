import { createContext, useContext } from 'react'

/** Desde dónde se llegó a la pantalla actual: la dirección y cuántas entradas atrás está. */
export interface Origen {
  a: string
  pasos: number
}

export const OrigenContext = createContext<Origen | null>(null)

/** A dónde lleva «Volver». Con `pasos` se retrocede en el historial; sin él, se navega a `a`. */
export interface Volver {
  a: string
  destino: string
  pasos?: number | undefined
}

/** Las pantallas a las que tiene sentido volver, con el nombre que se les da en el enlace. */
const DESTINOS: readonly [ruta: string, nombre: string][] = [
  ['/flota', 'Torre de control'],
  ['/alertas', 'Alertas'],
  ['/configuracion', 'Configuración'],
]

/**
 * Vuelve a la pantalla de la que se llegó, con sus filtros. Sin esa historia (enlace directo o una
 * pantalla sin nombre aquí), lleva a `porDefecto`.
 */
export function useVolver(porDefecto: Volver): Volver {
  const origen = useContext(OrigenContext)
  if (!origen) return porDefecto
  const ruta = origen.a.split(/[?#]/)[0]
  const destino = DESTINOS.find(([base]) => ruta === base || ruta?.startsWith(`${base}/`))?.[1]
  return destino ? { a: origen.a, destino, pasos: origen.pasos } : porDefecto
}
