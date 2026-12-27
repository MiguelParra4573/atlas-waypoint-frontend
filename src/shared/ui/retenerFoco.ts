import type { KeyboardEvent } from 'react'

const ENFOCABLES = 'a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]'

/** Mantiene Tab y Shift+Tab dentro de la ventana, también cuando el foco está en ella misma. */
export function retenerFoco(e: KeyboardEvent, ventana: HTMLElement) {
  const elementos = [...ventana.querySelectorAll<HTMLElement>(ENFOCABLES)].filter(
    (el) => el.tabIndex >= 0 && !el.matches(':disabled'),
  )
  const actual = document.activeElement
  const borde = e.shiftKey ? elementos[0] : elementos.at(-1)
  if (actual !== ventana && actual !== borde) return
  e.preventDefault()
  const destino = e.shiftKey ? elementos.at(-1) : elementos[0]
  destino?.focus()
}
