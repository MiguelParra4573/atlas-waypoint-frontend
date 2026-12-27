import { useSyncExternalStore } from 'react'

/** Una sola preferencia para todas las tablas de la aplicación. */
export const CLAVE_FILAS = 'atlas.tablas.filasPorPagina'
export const TAMANOS = [10, 25, 50] as const
export type Tamano = (typeof TAMANOS)[number]

const oyentes = new Set<() => void>()
/** Lo elegido cuando el navegador no deja guardarlo: vale mientras dure la página. */
let sinGuardar: Tamano | null = null

const esTamano = (n: number): n is Tamano => (TAMANOS as readonly number[]).includes(n)

/** Lo guardado puede faltar, estar roto o no dejarse leer: entonces son 10. */
function leer(): Tamano {
  if (sinGuardar) return sinGuardar
  try {
    const guardado = Number(localStorage.getItem(CLAVE_FILAS))
    return esTamano(guardado) ? guardado : 10
  } catch {
    return 10
  }
}

export function elegirFilasPorPagina(tamano: number) {
  if (!esTamano(tamano)) return
  try {
    localStorage.setItem(CLAVE_FILAS, String(tamano))
    sinGuardar = null
  } catch {
    sinGuardar = tamano
  }
  oyentes.forEach((avisar) => avisar())
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar)
  window.addEventListener('storage', avisar)
  return () => {
    oyentes.delete(avisar)
    window.removeEventListener('storage', avisar)
  }
}

export function useFilasPorPagina(): Tamano {
  return useSyncExternalStore(suscribir, leer)
}
