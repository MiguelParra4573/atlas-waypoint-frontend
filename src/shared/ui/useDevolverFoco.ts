import { useEffect } from 'react'

/**
 * Al cerrarse una ventana, devuelve el foco a lo que lo tenía cuando se abrió. Si ya no existe o
 * está deshabilitado, no hace nada. Debe llamarse antes del efecto que mete el foco en la ventana.
 */
export function useDevolverFoco(abierto: boolean) {
  useEffect(() => {
    if (!abierto) return
    const origen = document.activeElement
    return () => {
      if (origen instanceof HTMLElement && origen.isConnected && !origen.matches(':disabled')) {
        origen.focus()
      }
    }
  }, [abierto])
}
