import { useEffect } from 'react'
import type { Filtrado } from './useFiltros'

type Vista = Pick<Filtrado, 'pagina' | 'tamano' | 'irA'>

/**
 * La página que se puede pintar con los filtros en la dirección: si quedó más allá del final (se
 * borró o cambió la lista), pasa a la última. Sin `total` (cargando) no toca nada.
 */
export function usePaginaDeFiltros({ pagina, tamano, irA }: Vista, total: number | undefined) {
  const ultima = total === undefined ? pagina : Math.max(0, Math.ceil(total / tamano) - 1)
  const fueraDeRango = pagina > ultima
  useEffect(() => {
    if (fueraDeRango) irA(ultima, true)
  }, [fueraDeRango, ultima, irA])
  return Math.min(pagina, ultima)
}

/** Pagina en pantalla una lista cargada entera y ya filtrada; `undefined` mientras no hay datos. */
export function useListaPaginada<T>(vista: Vista, filas: readonly T[] | undefined) {
  const { tamano, irA } = vista
  const pagina = usePaginaDeFiltros(vista, filas?.length)
  return {
    visibles: filas?.slice(pagina * tamano, (pagina + 1) * tamano) ?? [],
    total: filas?.length ?? 0,
    pagina,
    irA,
    /** Salta a la página de la fila en esa posición; `-1` (no está) no hace nada. */
    irAFila(indice: number) {
      if (indice >= 0) irA(Math.floor(indice / tamano))
    },
  }
}
