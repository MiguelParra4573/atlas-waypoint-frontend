/** Lo común de los paneles que flotan junto a un control: menús y listas pintados fuera de él. */

export const SEPARACION = 4
export const MARGEN = 8

/** Si el control sigue a la vista: dentro de la ventana y de los contenedores que se desplazan. */
export function aLaVista(control: HTMLElement) {
  const r = control.getBoundingClientRect()
  const fuera = (top: number, right: number, bottom: number, left: number) =>
    r.bottom < top || r.left > right || r.top > bottom || r.right < left
  if (fuera(0, window.innerWidth, window.innerHeight, 0)) return false
  for (let padre = control.parentElement; padre; padre = padre.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(padre)
    if (![overflowX, overflowY].some((o) => o === 'auto' || o === 'scroll' || o === 'hidden')) {
      continue
    }
    const c = padre.getBoundingClientRect()
    if (fuera(c.top, c.right, c.bottom, c.left)) return false
  }
  return true
}

/**
 * Avisa cuando algo puede haber movido al control: cambia el tamaño de la ventana (o de lo que deja
 * libre el teclado del celular) o se desplaza cualquier contenedor. Devuelve cómo dejar de escuchar.
 */
export function seguirMovimiento(
  alRedimensionar: () => void,
  alDesplazar: (e: Event) => void,
): () => void {
  const vista = window.visualViewport
  window.addEventListener('resize', alRedimensionar)
  // En la captura: se desplazan contenedores internos, no la ventana.
  window.addEventListener('scroll', alDesplazar, true)
  vista?.addEventListener('resize', alRedimensionar)
  vista?.addEventListener('scroll', alRedimensionar)
  return () => {
    window.removeEventListener('resize', alRedimensionar)
    window.removeEventListener('scroll', alDesplazar, true)
    vista?.removeEventListener('resize', alRedimensionar)
    vista?.removeEventListener('scroll', alRedimensionar)
  }
}
