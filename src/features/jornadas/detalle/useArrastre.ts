import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as PointerDeReact,
  type RefObject,
} from 'react'
import { destinoDeArrastre, mismoOrden, moverA } from './reglas'

/** A esta distancia del borde, la pantalla se desplaza sola mientras se arrastra. */
const BORDE_PX = 80
const PASO_PX = 12

function acercarBorde(lista: Element, y: number) {
  const alto = window.innerHeight
  const paso = y < BORDE_PX ? -PASO_PX : y > alto - BORDE_PX ? PASO_PX : 0
  if (paso) lista.closest('.layout__content')?.scrollBy?.(0, paso)
}

/**
 * Arrastrar filas con ratón o dedo. Escucha en la ventana: al reordenar se mueve el nodo que se
 * agarró y dejaría de recibir los eventos.
 */
export function useArrastre(
  lista: RefObject<HTMLElement | null>,
  ids: string[],
  alSoltar: (ids: string[], movida: string) => void,
) {
  const [arrastre, setArrastre] = useState<{ id: string; orden: string[] } | null>(null)
  const soltarEscuchas = useRef<() => void>(undefined)
  useEffect(() => () => soltarEscuchas.current?.(), [])

  function empezar(e: PointerDeReact, id: string) {
    if (e.button !== 0 || soltarEscuchas.current) return
    // Sin esto el ratón seleccionaría texto.
    e.preventDefault()
    let orden = ids
    setArrastre({ id, orden })

    const mover = (ev: PointerEvent) => {
      const contenedor = lista.current
      if (!contenedor) return
      const medios = [...contenedor.querySelectorAll<HTMLElement>('[data-parada]')]
        .filter((fila) => fila.dataset.parada !== id)
        .map((fila) => {
          const { top, height } = fila.getBoundingClientRect()
          return top + height / 2
        })
      const nuevo = moverA(orden, id, destinoDeArrastre(medios, ev.clientY))
      if (!mismoOrden(nuevo, orden)) {
        orden = nuevo
        setArrastre({ id, orden })
      }
      acercarBorde(contenedor, ev.clientY)
    }
    const terminar = (soltado: boolean) => {
      soltarEscuchas.current?.()
      setArrastre(null)
      if (soltado && !mismoOrden(orden, ids)) alSoltar(orden, id)
    }
    const soltar = () => terminar(true)
    const cancelar = () => terminar(false)
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') cancelar()
    }

    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', soltar)
    window.addEventListener('pointercancel', cancelar)
    window.addEventListener('keydown', tecla)
    soltarEscuchas.current = () => {
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', soltar)
      window.removeEventListener('pointercancel', cancelar)
      window.removeEventListener('keydown', tecla)
      soltarEscuchas.current = undefined
    }
  }

  return { arrastrada: arrastre?.id ?? null, orden: arrastre?.orden ?? null, empezar }
}
