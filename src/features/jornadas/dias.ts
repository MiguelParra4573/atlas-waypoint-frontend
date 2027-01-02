import { diaSemana, fechaLegible, sumarDias } from '../../shared/tiempo'

/** De hoy a 7 días adelante: hasta donde se planifica. */
export const DIAS_A_LA_VISTA = 8

const enDias = (fecha: string) => Date.parse(fecha) / 86_400_000

/** El día pedido en la dirección, o hoy si no es una fecha que exista. */
export function diaPedido(texto: string | null, hoy: string): string {
  const valido =
    texto !== null &&
    /^\d{4}-\d{2}-\d{2}$/.test(texto) &&
    !Number.isNaN(Date.parse(texto)) &&
    sumarDias(texto, 0) === texto
  return valido ? texto : hoy
}

/**
 * Los días de la tira donde cae `dia`. Van en bloques contados desde hoy, así elegir uno no mueve
 * la tira.
 */
export function tiraDe(dia: string, hoy: string): string[] {
  const bloque = Math.floor((enDias(dia) - enDias(hoy)) / DIAS_A_LA_VISTA)
  const primero = sumarDias(hoy, bloque * DIAS_A_LA_VISTA)
  return Array.from({ length: DIAS_A_LA_VISTA }, (_, i) => sumarDias(primero, i))
}

/** `lunes 4 de enero`. */
export function diaLargo(fecha: string): string {
  return `${diaSemana(fecha)} ${fechaLegible(fecha).replace(/ de \d+$/, '')}`
}
