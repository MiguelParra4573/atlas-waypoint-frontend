import { useCallback, useState } from 'react'

const CLAVE = 'waypoint.torre.alertas-contraidas'

function leer(): boolean {
  try {
    return localStorage.getItem(CLAVE) === 'si'
  } catch {
    return false
  }
}

/** Si el panel de alertas de la torre está plegado; el navegador recuerda la elección. */
export function usePanelContraido() {
  const [contraido, setContraido] = useState(leer)
  const alternar = useCallback(() => {
    const nuevo = !contraido
    setContraido(nuevo)
    try {
      localStorage.setItem(CLAVE, nuevo ? 'si' : 'no')
    } catch {
      // Sin almacenamiento la elección dura lo que la pantalla.
    }
  }, [contraido])
  return { contraido, alternar }
}
