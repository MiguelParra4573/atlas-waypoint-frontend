import { INDICADORES, type CodigoIndicador } from './catalogo'

/** En meta, cerca de incumplir, fuera de meta, o acumulando sin llegar todavía. */
export type Cumplimiento = 'ok' | 'wa' | 'er' | 'curso'

/** A qué distancia de la meta se avisa que está cerca: 10 %. */
const MARGEN = 0.1

export const TEXTO_CUMPLIMIENTO: Record<Cumplimiento, string> = {
  ok: 'En meta',
  wa: 'Cerca del límite',
  er: 'Fuera de meta',
  curso: 'En curso',
}

/** La única regla de color de los indicadores. `null` sin dato o sin meta: se ve neutro. */
export function cumplimientoDe(
  codigo: CodigoIndicador,
  valor: number | null,
  meta: number | null,
): Cumplimiento | null {
  if (valor === null || meta === null) return null
  const { meta: tipo, acumula } = INDICADORES[codigo]
  if (tipo === 'minimo') {
    if (valor >= meta) return 'ok'
    if (acumula) return 'curso'
    return valor >= meta * (1 - MARGEN) ? 'wa' : 'er'
  }
  if (valor > meta) return 'er'
  return meta > 0 && valor > meta * (1 - MARGEN) ? 'wa' : 'ok'
}

/** Cuánto de la meta lleva, de 0 a 1. Con un máximo, la barra llena es el tope. */
export function avanceDe(valor: number | null, meta: number | null): number {
  if (valor === null || meta === null) return 0
  if (meta === 0) return valor > 0 ? 1 : 0
  return Math.min(1, Math.max(0, valor / meta))
}
