import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'

type Foco = 'primero' | 'ultimo'

const itemsDe = (menu: HTMLElement | null) => [
  ...(menu?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []),
]

/**
 * El comportamiento de un "menu button" de WAI-ARIA: flechas, Inicio, Fin, Escape, Tab, clic fuera y
 * foco de vuelta al botón. El menú puede estar fuera del contenedor del botón (en el `body`).
 *
 * @param contexto si cambia (p. ej. la ruta) con el menú abierto, queda cerrado.
 */
export function useMenu(contexto = '') {
  const [apertura, setApertura] = useState<{ contexto: string; foco: Foco } | null>(null)
  const raiz = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const id = useId()
  const idBoton = `${id}-boton`
  const idMenu = `${id}-menu`
  const abierto = apertura?.contexto === contexto
  const foco = apertura?.foco

  useEffect(() => {
    if (!abierto) return
    itemsDe(menu.current)
      .at(foco === 'ultimo' ? -1 : 0)
      ?.focus()

    function alPulsarFuera(e: Event) {
      const destino = e.target as Node
      if (!raiz.current?.contains(destino) && !menu.current?.contains(destino)) setApertura(null)
    }
    // En la captura: el mapa detiene la propagación de sus propios controles.
    document.addEventListener('pointerdown', alPulsarFuera, true)
    return () => document.removeEventListener('pointerdown', alPulsarFuera, true)
  }, [abierto, foco])

  const abrir = (enFoco: Foco) => setApertura({ contexto, foco: enFoco })
  const cerrar = useCallback(() => setApertura(null), [])
  const alternar = () => (abierto ? cerrar() : abrir('primero'))

  function cerrarYVolverAlBoton() {
    boton.current?.focus()
    cerrar()
  }

  function alTeclearBoton(e: KeyboardEvent) {
    // Con el menú abierto y el foco de vuelta en el botón, Escape y Tab también lo cierran.
    if (abierto && (e.key === 'Escape' || e.key === 'Tab')) {
      // Este Escape es del menú: no debe cerrar también el panel que lo contiene.
      if (e.key === 'Escape') e.stopPropagation()
      return cerrar()
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const destino = e.key === 'ArrowDown' ? 'primero' : 'ultimo'
    if (abierto)
      itemsDe(menu.current)
        .at(destino === 'ultimo' ? -1 : 0)
        ?.focus()
    else abrir(destino)
  }

  function alTeclearMenu(e: KeyboardEvent) {
    // Sin prevenir el Tab: con el foco ya en el botón, el navegador sigue desde ahí.
    if (e.key === 'Tab') return cerrarYVolverAlBoton()
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      return cerrarYVolverAlBoton()
    }
    const enfocado = document.activeElement as HTMLElement
    // Un enlace no se activa solo con la barra espaciadora; un botón sí.
    if (e.key === ' ' && enfocado.tagName === 'A') {
      e.preventDefault()
      return enfocado.click()
    }
    const lista = itemsDe(menu.current)
    const actual = lista.indexOf(enfocado)
    const destinos: Record<string, number> = {
      ArrowDown: (actual + 1) % lista.length,
      ArrowUp: actual <= 0 ? lista.length - 1 : actual - 1,
      Home: 0,
      End: lista.length - 1,
    }
    const destino = destinos[e.key]
    if (destino === undefined) return
    e.preventDefault()
    lista[destino]?.focus()
  }

  return {
    abierto,
    raiz,
    boton,
    menu,
    idBoton,
    idMenu,
    alternar,
    cerrar,
    cerrarYVolverAlBoton,
    alTeclearBoton,
    alTeclearMenu,
  }
}
