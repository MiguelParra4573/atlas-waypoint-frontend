import { vi } from 'vitest'

/**
 * jsdom no anima: esto finge un navegador que sí, para probar lo que se ve mientras algo sale.
 * Devuelve cómo dar por terminadas las animaciones.
 */
export function fingirAnimaciones() {
  let terminar = () => {}
  const finished = new Promise<void>((resolve) => {
    terminar = resolve
  })
  Element.prototype.getAnimations = () => [{ finished } as unknown as Animation]
  return { terminar: () => terminar() }
}

/** Para `afterEach`: deja el documento sin animaciones ni consultas de medios fingidas. */
export function dejarDeAnimar() {
  delete (Element.prototype as Partial<Element>).getAnimations
  vi.unstubAllGlobals()
}

export function pedirMenosMovimiento() {
  vi.stubGlobal('matchMedia', (consulta: string) => ({
    matches: consulta.includes('prefers-reduced-motion'),
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}
