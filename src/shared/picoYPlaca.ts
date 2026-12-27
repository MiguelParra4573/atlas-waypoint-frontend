/** Textos del pico y placa que comparten la configuración y la torre. */

export interface FranjaPico {
  /** `HH:mm`, incluida. */
  start: string
  /** `HH:mm`, excluida. */
  end: string
}

/** `a`, `a y b`, `a, b y c`. */
export function enumerar(elementos: readonly (string | number)[]): string {
  if (elementos.length <= 1) return elementos.join('')
  return `${elementos.slice(0, -1).join(', ')} y ${elementos.at(-1)}`
}

export const textoFranjas = (franjas: readonly FranjaPico[]): string =>
  enumerar(franjas.map((f) => `${f.start} a ${f.end}`))
