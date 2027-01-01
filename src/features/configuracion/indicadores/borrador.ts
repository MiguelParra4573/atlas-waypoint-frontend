import type { AjusteIndicador } from '../../../shared/indicadores/api'
import { INDICADORES } from '../../../shared/indicadores/catalogo'

/** Un indicador mientras se edita: la meta es lo escrito, en la unidad que ve el usuario. */
export interface Borrador extends Omit<AjusteIndicador, 'target'> {
  meta: string
}

const PATRON = /^\d{0,7}([.,]\d{0,2})?$/

/** Solo deja escribir números con hasta dos decimales, con punto o coma. */
export const filtrarMeta = (texto: string, anterior: string) =>
  PATRON.test(texto.trim()) ? texto.trim() : anterior

export const aBorrador = ({ target, ...a }: AjusteIndicador): Borrador => ({
  ...a,
  meta: target === null ? '' : String(Number((target / INDICADORES[a.code].porUnidad).toFixed(2))),
})

const numero = (meta: string) => Number(meta.replace(',', '.'))

export function errorDeMeta({ code, meta }: Borrador): string | null {
  if (meta === '') return null
  const { metaMaxima } = INDICADORES[code]
  const valor = meta === '.' || meta === ',' ? NaN : numero(meta)
  if (Number.isNaN(valor)) return 'Escribe un número.'
  return valor > metaMaxima ? `El máximo es ${metaMaxima.toLocaleString('es-EC')}.` : null
}

export const aAjuste = ({ meta, ...b }: Borrador): AjusteIndicador => ({
  ...b,
  target: meta === '' ? null : numero(meta) * INDICADORES[b.code].porUnidad,
})

/** La lista con el elemento de `desde` un puesto antes (-1) o después (+1). */
export function mover<T>(lista: T[], desde: number, paso: -1 | 1): T[] {
  const hasta = desde + paso
  if (hasta < 0 || hasta >= lista.length) return lista
  const copia = [...lista]
  const [elemento] = copia.splice(desde, 1)
  copia.splice(hasta, 0, elemento!)
  return copia
}
