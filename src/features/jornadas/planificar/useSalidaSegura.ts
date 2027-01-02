import { useEffect, type RefObject } from 'react'
import { useBlocker } from 'react-router'

/**
 * Con trabajo sin guardar, detiene la salida: la de dentro de la aplicación queda en el `blocker`
 * para confirmarla, y al cerrar o recargar pregunta el navegador. `guardado` la deja pasar.
 */
export function useSalidaSegura(hayTrabajo: boolean, guardado: RefObject<boolean>) {
  useEffect(() => {
    if (!hayTrabajo) return
    const alSalir = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', alSalir)
    return () => window.removeEventListener('beforeunload', alSalir)
  }, [hayTrabajo])

  return useBlocker(
    ({ currentLocation, nextLocation }) =>
      hayTrabajo && !guardado.current && currentLocation.pathname !== nextLocation.pathname,
  )
}
