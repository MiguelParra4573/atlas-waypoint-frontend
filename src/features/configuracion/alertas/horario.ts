import { enumerar } from '../../../shared/picoYPlaca'
import { DIAS, NOMBRE_DIA, type DiaPico } from './picoYPlacaApi'
import type { Horario } from './reglasApi'

export const LABORABLES: readonly DiaPico[] = DIAS.slice(0, 5)

export const HORARIO_VACIO: Horario = { days: [], start: '', end: '' }

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/

/** `HH:mm` con ceros a la izquierda se compara bien como texto. */
export const terminaAlDiaSiguiente = ({ start, end }: Horario) =>
  HORA.test(start) && HORA.test(end) && end < start

export function erroresDeHorario({ days, start, end }: Horario) {
  return {
    'horario.days': days.length === 0 ? 'Elige al menos un día' : null,
    'horario.start': HORA.test(start) ? null : 'Indica la hora de inicio',
    'horario.end': !HORA.test(end)
      ? 'Indica la hora de fin'
      : end === start
        ? 'La hora de fin debe ser distinta de la de inicio'
        : null,
  }
}

const nombre = (dia: DiaPico) => NOMBRE_DIA[dia].toLowerCase()

/** «todos los días», «lunes a viernes» (tres o más seguidos) o «lunes, miércoles y viernes». */
export function textoDias(dias: readonly DiaPico[]): string {
  const ordenados = DIAS.filter((d) => dias.includes(d))
  if (ordenados.length === DIAS.length) return 'todos los días'
  const primero = ordenados[0]
  const ultimo = ordenados.at(-1)
  const seguidos =
    primero !== undefined &&
    ultimo !== undefined &&
    DIAS.indexOf(ultimo) - DIAS.indexOf(primero) === ordenados.length - 1
  return seguidos && ordenados.length > 2
    ? `${nombre(primero)} a ${nombre(ultimo)}`
    : enumerar(ordenados.map(nombre))
}

const siguiente = (h: Horario) => (terminaAlDiaSiguiente(h) ? ' (día siguiente)' : '')

/** Cuándo avisa una regla de entrada a una zona. */
export function resumenZona(zona: string, horario: Horario | null | undefined): string {
  const cuando = horario
    ? `${textoDias(horario.days)}, ${horario.start} a ${horario.end}${siguiente(horario)}`
    : 'a cualquier hora'
  return `Entrada a ${zona} · ${cuando}`
}

/** Cuándo avisa una regla de fuera de horario. */
export function resumenFueraDeHorario(horario: Horario): string {
  return `Se mueve entre ${horario.start} y ${horario.end}${siguiente(horario)} · ${textoDias(horario.days)}`
}
