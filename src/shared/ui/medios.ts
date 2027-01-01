import { useCallback, useSyncExternalStore } from 'react'

/** El mismo corte que la torre: por debajo, la tarjeta es una hoja inferior y no hay puntero. */
export const CONSULTA_ESTRECHA = '(max-width: 900px)'
/** Teléfonos: los paneles ocupan la pantalla y los objetivos táctiles crecen. */
export const CONSULTA_CELULAR = '(max-width: 600px)'
/** Hasta aquí, lo que flota abierto sobre el mapa tapa buena parte de él. */
export const CONSULTA_MAPA_MEDIANO = '(max-width: 1440px)'
export const CONSULTA_MENOS_MOVIMIENTO = '(prefers-reduced-motion: reduce)'

/** Si la consulta de medios se cumple ahora; `false` donde no existe `matchMedia`. */
export function coincide(consulta: string): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(consulta).matches
}

/** Como {@link coincide}, pero el componente se actualiza cuando cambia. */
export function useCoincide(consulta: string): boolean {
  const suscribir = useCallback(
    (avisar: () => void) => {
      if (typeof window.matchMedia !== 'function') return () => {}
      const medio = window.matchMedia(consulta)
      medio.addEventListener('change', avisar)
      return () => medio.removeEventListener('change', avisar)
    },
    [consulta],
  )
  return useSyncExternalStore(suscribir, () => coincide(consulta))
}
