import { useEffect, useState } from 'react'
import { DUR_MEDIA_MS } from './movimiento'

/** Con más filas a la vista que estas no se anima ninguna. */
export const MAX_FILAS_ANIMADAS = 50

const NINGUNA: ReadonlySet<string> = new Set()

/**
 * Las filas que acaban de aparecer (búsqueda, filtro, página o dato nuevo), por su clave. La primera
 * carga no cuenta, ni un refresco que trae las mismas filas.
 *
 * @param claves las que se ven, o `null` mientras no hay datos.
 */
export function useFilasNuevas(claves: readonly string[] | null): ReadonlySet<string> {
  const [estado, setEstado] = useState<{
    claves: readonly string[] | null
    nuevas: ReadonlySet<string>
  }>({ claves: null, nuevas: NINGUNA })

  let actual = estado
  if (claves !== null && !mismas(claves, estado.claves)) {
    const antes = new Set(estado.claves)
    const animar = estado.claves !== null && claves.length <= MAX_FILAS_ANIMADAS
    const nuevas = animar ? claves.filter((c) => !antes.has(c)) : []
    actual = { claves, nuevas: nuevas.length ? new Set(nuevas) : NINGUNA }
    setEstado(actual)
  }

  const { nuevas } = actual
  useEffect(() => {
    if (nuevas.size === 0) return
    const reloj = setTimeout(() => setEstado((e) => ({ ...e, nuevas: NINGUNA })), DUR_MEDIA_MS)
    return () => clearTimeout(reloj)
  }, [nuevas])

  return nuevas
}

function mismas(a: readonly string[], b: readonly string[] | null): boolean {
  return b !== null && a.length === b.length && a.every((clave, i) => clave === b[i])
}
