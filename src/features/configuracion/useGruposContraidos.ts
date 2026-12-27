import { useEffect, useState } from 'react'
import type { TonoGrupo } from './secciones'

/** Dónde se recuerda qué grupos del menú quedaron contraídos. */
export const CLAVE_GRUPOS = 'atlas.configuracion.gruposContraidos'

/** Lo guardado puede faltar, estar roto o no dejarse leer: entonces todos van abiertos. */
function leer(): string[] {
  try {
    const guardado: unknown = JSON.parse(localStorage.getItem(CLAVE_GRUPOS) ?? '[]')
    return Array.isArray(guardado) ? guardado.filter((g) => typeof g === 'string') : []
  } catch {
    return []
  }
}

/**
 * Qué grupos del menú están contraídos. El de la pantalla actual se abre al llegar a ella; si el
 * usuario lo contrae estando ahí, se respeta.
 */
export function useGruposContraidos(actual: TonoGrupo | undefined, pathname: string) {
  const [contraidos, setContraidos] = useState(() => leer().filter((g) => g !== actual))

  const [rutaVista, setRutaVista] = useState(pathname)
  if (rutaVista !== pathname) {
    setRutaVista(pathname)
    setContraidos((previos) => previos.filter((g) => g !== actual))
  }

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_GRUPOS, JSON.stringify(contraidos))
    } catch {
      // Sin almacenamiento (bloqueado o lleno) el menú funciona igual, solo no recuerda.
    }
  }, [contraidos])

  function alternar(grupo: TonoGrupo) {
    setContraidos((previos) =>
      previos.includes(grupo) ? previos.filter((g) => g !== grupo) : [...previos, grupo],
    )
  }

  return { contraidos, alternar }
}
