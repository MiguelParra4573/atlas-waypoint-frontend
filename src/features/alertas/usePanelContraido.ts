import { useCallback, useState } from 'react'

const CLAVE_ALERTAS = 'waypoint.torre.alertas-contraidas'

function leer(clave: string): boolean {
  try {
    return localStorage.getItem(clave) === 'si'
  } catch {
    return false
  }
}

/** Si un panel de la torre (por defecto, el de alertas) está plegado; el navegador lo recuerda. */
export function usePanelContraido(clave = CLAVE_ALERTAS) {
  const [contraido, setContraido] = useState(() => leer(clave))
  const alternar = useCallback(() => {
    const nuevo = !contraido
    setContraido(nuevo)
    try {
      localStorage.setItem(clave, nuevo ? 'si' : 'no')
    } catch {
      // Sin almacenamiento la elección dura lo que la pantalla.
    }
  }, [clave, contraido])
  return { contraido, alternar }
}
