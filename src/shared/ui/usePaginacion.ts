import { useState } from 'react'
import { useFilasPorPagina } from './filasPorPagina'

/**
 * Página actual de una lista. Se recuerda la primera fila y no el número de página, y todo ajuste
 * se hace durante el render: nunca se pinta ni se pide una página equivocada.
 *
 * @param reinicio identifica filtros y búsqueda: si cambia, se vuelve a la primera página.
 */
export function usePaginacion(reinicio = '') {
  const tamano = useFilasPorPagina()
  const [estado, setEstado] = useState({ primera: 0, tamano, reinicio })

  let actual = estado
  if (estado.reinicio !== reinicio) {
    actual = { primera: 0, tamano, reinicio }
  } else if (estado.tamano !== tamano) {
    // La primera fila que se veía queda en la página nueva.
    const primera = Math.floor(estado.primera / tamano) * tamano
    actual = { primera, tamano, reinicio }
  }
  if (actual !== estado) setEstado(actual)
  const pagina = Math.floor(actual.primera / tamano)

  return {
    pagina,
    tamano,
    irA(destino: number) {
      setEstado((e) => ({ ...e, primera: destino * e.tamano }))
    },
    /**
     * Si la página quedó más allá del total (se borró su última fila), pasa a la última válida.
     * Sin total (cargando) no toca nada. Se llama durante el render y devuelve la página a pintar.
     */
    limitar(total: number | undefined): number {
      if (total === undefined) return pagina
      const ultima = Math.max(0, Math.ceil(total / tamano) - 1)
      if (pagina <= ultima) return pagina
      setEstado({ primera: ultima * tamano, tamano, reinicio })
      return ultima
    },
  }
}

/**
 * Pagina en pantalla una lista que se carga entera. `filas` es `undefined` mientras no hay datos.
 * Un refresco que trae las mismas filas no mueve la página.
 */
export function usePaginaEnPantalla<T>(filas: readonly T[] | undefined, reinicio = '') {
  const paginacion = usePaginacion(reinicio)
  const { tamano, irA } = paginacion
  const total = filas?.length ?? 0
  const pagina = paginacion.limitar(filas?.length)
  return {
    visibles: filas?.slice(pagina * tamano, (pagina + 1) * tamano) ?? [],
    total,
    pagina,
    tamano,
    irA,
    /** Salta a la página de la fila en esa posición; `-1` (no está) no hace nada. */
    irAFila(indice: number) {
      if (indice >= 0) irA(Math.floor(indice / tamano))
    },
  }
}
