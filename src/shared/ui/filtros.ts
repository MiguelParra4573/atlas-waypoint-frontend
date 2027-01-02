/**
 * Qué filtros tiene una pantalla y cómo se leen de la dirección. Cada pantalla los describe; la
 * barra los pinta (`BarraFiltros`) y `useFiltros` los guarda en la dirección.
 */
import type { ReactNode } from 'react'
import { sumarDias } from '../tiempo'
import type { ControlProps } from './Field'

export interface OpcionDeFiltro {
  valor: string
  etiqueta: string
}

/** Lo que recibe el control propio de una lista larga; encaja con `Combobox`. */
export interface CampoDeLista extends ControlProps {
  valor: string | null
  alCambiar: (valor: string | null) => void
}

interface Comun {
  etiqueta: string
  /** Va en «Más filtros»; los demás quedan a la vista. */
  secundario?: boolean | undefined
  /** La pantalla lo pinta con su propio control: la barra ni lo ofrece ni lo repite como puesto. */
  propio?: boolean | undefined
}

/** `P` son los nombres de los parámetros en la dirección. */
export type Filtro<P extends string = string> =
  | {
      tipo: 'busqueda'
      param: P
      etiqueta: string
      placeholder?: string | undefined
    }
  | (Comun & {
      tipo: 'opciones'
      param: P
      /** Si aún no llegaron (lista vacía), se respeta lo que diga la dirección. */
      opciones: readonly OpcionDeFiltro[]
      /** Cómo se llama no filtrar; por omisión, «Todos». */
      sinFiltro?: string | undefined
    })
  | (Comun & {
      tipo: 'lista'
      param: P
      control: (campo: CampoDeLista) => ReactNode
      /** Cómo se lee lo elegido en la etiqueta de filtro aplicado. */
      nombreDe: (valor: string) => string | undefined
      admite?: ((valor: string) => boolean) | undefined
    })
  | (Comun & { tipo: 'rango'; desde: P; hasta: P })
  | (Comun & { tipo: 'siNo'; param: P })

/** El valor que toma en la dirección un filtro de sí/no marcado. */
export const SI = 'si'

export interface Lectura<P extends string> {
  /** Lo que se le pide al servidor: lo desconocido y los rangos imposibles no están. */
  valores: Record<P, string | null>
  /** Las fechas tal como se ven en sus campos, aunque el rango no valga. */
  fechas: Partial<Record<P, string>>
  /** Por el parámetro `desde`, qué tiene de malo su rango. */
  errores: Partial<Record<P, string>>
}

function fechaValida(texto: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(texto) && !Number.isNaN(Date.parse(texto))
    ? sumarDias(texto, 0) === texto
    : false
}

export function parametrosDe<P extends string>(filtro: Filtro<P>): P[] {
  return filtro.tipo === 'rango' ? [filtro.desde, filtro.hasta] : [filtro.param]
}

function valido<P extends string>(filtro: Filtro<P>, valor: string): boolean {
  switch (filtro.tipo) {
    case 'opciones':
      return filtro.opciones.length === 0 || filtro.opciones.some((o) => o.valor === valor)
    case 'lista':
      return filtro.admite?.(valor) ?? true
    case 'siNo':
      return valor === SI
    default:
      return true
  }
}

export function leerFiltros<P extends string>(
  filtros: readonly Filtro<P>[],
  params: URLSearchParams,
): Lectura<P> {
  const valores = {} as Record<P, string | null>
  const fechas: Partial<Record<P, string>> = {}
  const errores: Partial<Record<P, string>> = {}
  for (const filtro of filtros) {
    if (filtro.tipo === 'rango') {
      for (const param of [filtro.desde, filtro.hasta]) {
        const texto = params.get(param) ?? ''
        if (fechaValida(texto)) fechas[param] = texto
        valores[param] = fechas[param] ?? null
      }
      const desde = valores[filtro.desde]
      const hasta = valores[filtro.hasta]
      if (desde && hasta && desde > hasta) {
        errores[filtro.desde] = 'La fecha final es anterior a la inicial.'
        valores[filtro.desde] = null
        valores[filtro.hasta] = null
      }
    } else {
      const texto = params.get(filtro.param)?.trim() ?? ''
      valores[filtro.param] = texto && valido(filtro, texto) ? texto : null
    }
  }
  return { valores, fechas, errores }
}

/** `2026-12-31` se lee `31/12/2026`. */
const dia = (fecha: string) => fecha.split('-').reverse().join('/')

export interface Aplicado<P extends string> {
  texto: string
  /** Los parámetros que se borran al quitarlo. */
  params: P[]
  secundario: boolean
  propio: boolean
}

/** Los filtros puestos, sin la búsqueda: esa ya se ve en su caja. */
export function aplicadosDe<P extends string>(
  filtros: readonly Filtro<P>[],
  { valores, fechas, errores }: Lectura<P>,
): Aplicado<P>[] {
  return filtros.flatMap((filtro) => {
    if (filtro.tipo === 'busqueda') return []
    const texto = textoAplicado(filtro, valores, fechas, errores)
    if (texto === null) return []
    const { secundario = false, propio = false } = filtro
    return [{ texto, params: parametrosDe(filtro), secundario, propio }]
  })
}

function textoAplicado<P extends string>(
  filtro: Exclude<Filtro<P>, { tipo: 'busqueda' }>,
  valores: Record<P, string | null>,
  fechas: Partial<Record<P, string>>,
  errores: Partial<Record<P, string>>,
): string | null {
  const { etiqueta } = filtro
  if (filtro.tipo === 'rango') {
    if (errores[filtro.desde]) return `${etiqueta}: rango no válido`
    const desde = fechas[filtro.desde]
    const hasta = fechas[filtro.hasta]
    if (desde && hasta) return `${etiqueta}: ${dia(desde)} a ${dia(hasta)}`
    if (desde) return `${etiqueta}: desde el ${dia(desde)}`
    return hasta ? `${etiqueta}: hasta el ${dia(hasta)}` : null
  }
  const valor = valores[filtro.param]
  if (!valor) return null
  switch (filtro.tipo) {
    case 'siNo':
      return etiqueta
    case 'lista':
      return `${etiqueta}: ${filtro.nombreDe(valor) ?? '…'}`
    case 'opciones':
      return `${etiqueta}: ${filtro.opciones.find((o) => o.valor === valor)?.etiqueta ?? valor}`
  }
}
