import { coincide, CONSULTA_MENOS_MOVIMIENTO } from './medios'

/** Las mismas duraciones de `movimiento.css`, para lo que se programa con relojes. */
export const DUR_MEDIA_MS = 200
export const DUR_PANEL_MS = 300

/** Cuánto esperar antes de quitar algo que sale: nada sin animaciones o con movimiento reducido. */
export function esperaDeSalida(): number {
  const anima = typeof Element.prototype.getAnimations === 'function'
  return anima && !coincide(CONSULTA_MENOS_MOVIMIENTO) ? DUR_MEDIA_MS : 0
}

/**
 * Deja en el lugar de un elemento recién quitado una copia inerte que se desvanece. El elemento de
 * verdad ya no está: ni recibe foco ni clics, y el foco vuelve sin esperar.
 */
function despedir(nodo: HTMLElement) {
  const padre = nodo.parentNode
  const siguiente = nodo.nextSibling
  queueMicrotask(() => {
    // Sigue puesto (StrictMode repite las referencias) o se fue con toda la pantalla.
    if (nodo.isConnected || !padre?.isConnected || esperaDeSalida() === 0) return
    const copia = nodo.cloneNode(true) as HTMLElement
    for (const el of [copia, ...copia.querySelectorAll('[id], [role]')]) {
      el.removeAttribute('id')
      el.removeAttribute('role')
    }
    copia.setAttribute('inert', '')
    copia.setAttribute('aria-hidden', 'true')
    copia.classList.add('saliendo')
    padre.insertBefore(copia, siguiente?.parentNode === padre ? siguiente : null)
    const quitar = () => copia.remove()
    const animaciones = copia.getAnimations()
    if (animaciones.length === 0) return quitar()
    void Promise.allSettled(animaciones.map((a) => a.finished)).then(quitar)
    // Si el navegador frena las animaciones (ventana tapada), el velo no se queda puesto.
    setTimeout(quitar, 2 * DUR_MEDIA_MS)
  })
}

/** `ref` para lo que debe desvanecerse al cerrarse: ventanas, avisos y menús. */
export function refSalida(nodo: HTMLElement | null) {
  if (!nodo) return
  return () => despedir(nodo)
}
