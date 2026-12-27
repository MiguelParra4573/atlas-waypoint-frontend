import { useEffect, useState, type FocusEvent, type PointerEvent } from 'react'

/**
 * Si se está usando una lista: puntero encima, foco dentro o un toque sin haber tocado todavía
 * fuera. Sirve para no moverla bajo el puntero.
 *
 * @param zona selector de lo que cuenta como la lista.
 */
export function useEnUso(zona: string) {
  const [sobre, setSobre] = useState(false)
  const [foco, setFoco] = useState(false)
  const [tocada, setTocada] = useState(false)

  useEffect(() => {
    if (!tocada) return
    function alTocar(e: Event) {
      if (!(e.target instanceof Element && e.target.closest(zona))) setTocada(false)
    }
    document.addEventListener('pointerdown', alTocar, true)
    return () => document.removeEventListener('pointerdown', alTocar, true)
  }, [tocada, zona])

  const enZona = (destino: EventTarget | null) =>
    destino instanceof Element && destino.closest(zona) !== null
  const alEntrarPuntero = (e: PointerEvent) =>
    e.pointerType === 'touch' ? setTocada(true) : setSobre(true)

  return {
    enUso: sobre || foco || tocada,
    /** Para cuando la lista deja de estar a la vista sin que lleguen los eventos de salida. */
    soltar: () => {
      setSobre(false)
      setFoco(false)
      setTocada(false)
    },
    puntero: {
      onPointerEnter: alEntrarPuntero,
      onPointerDown: alEntrarPuntero,
      onPointerLeave: (e: PointerEvent) => {
        if (e.pointerType !== 'touch') setSobre(false)
      },
    },
    teclado: {
      onFocus: (e: FocusEvent) => setFoco(enZona(e.target)),
      onBlur: (e: FocusEvent) => setFoco(enZona(e.relatedTarget)),
    },
  }
}
