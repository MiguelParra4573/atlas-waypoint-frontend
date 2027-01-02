import type { DiaLaborable } from './horarioApi'

export const NOMBRES_DIA = [
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
  'domingo',
] as const

/** `dayOfWeek` ISO (1 = lunes). */
export const nombreDia = (dia: number): string => NOMBRES_DIA[dia - 1] ?? ''

export const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1)

export interface TiemposReparto {
  loadMinutes: number
  closingMarginMinutes: number
  breakMinutes: number | null
}

const aMinutos = (hora: string) => {
  const [h = 0, m = 0] = hora.split(':').map(Number)
  return h * 60 + m
}

const aHora = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`

/** Salida a ruta, regreso límite y minutos de reparto (pueden ser cero o negativos). */
export function jornada(
  { start, end }: Pick<DiaLaborable, 'start' | 'end'>,
  { loadMinutes, closingMarginMinutes, breakMinutes }: TiemposReparto,
) {
  const salida = aMinutos(start) + loadMinutes
  const regreso = aMinutos(end) - closingMarginMinutes
  return { salida, regreso, reparto: regreso - salida - (breakMinutes ?? 0) }
}

export function duracion(minutos: number): string {
  const horas = Math.floor(minutos / 60)
  const resto = minutos % 60
  if (horas === 0) return `${resto} min`
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`
}

const enumerar = (partes: string[]) =>
  partes.length < 2 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`

/** «lunes a viernes», «lunes y martes», «lunes, miércoles y viernes». */
export function nombrarDias(dias: readonly number[]): string {
  const orden = dias.toSorted((a, b) => a - b)
  const tramos: number[][] = []
  for (const dia of orden) {
    const ultimo = tramos.at(-1)
    if (ultimo && ultimo.at(-1) === dia - 1) ultimo.push(dia)
    else tramos.push([dia])
  }
  return enumerar(
    tramos.flatMap((t) =>
      // Dos días seguidos se nombran los dos: «lunes a martes» suena a error.
      t.length > 2 ? [`${nombreDia(t[0]!)} a ${nombreDia(t.at(-1)!)}`] : t.map(nombreDia),
    ),
  )
}

const aLas = (hora: string) => `${hora.startsWith('01:') ? 'a la' : 'a las'} ${hora}`

/** Una frase por cada grupo de días con el mismo horario, en el orden de la semana. */
export function resumirHorario(dias: readonly DiaLaborable[], tiempos: TiemposReparto): string[] {
  const grupos = new Map<string, DiaLaborable[]>()
  for (const dia of dias.toSorted((a, b) => a.dayOfWeek - b.dayOfWeek)) {
    const clave = `${dia.start}-${dia.end}`
    grupos.set(clave, [...(grupos.get(clave) ?? []), dia])
  }
  return [...grupos.values()].map((grupo) => {
    const primero = grupo[0]!
    const quienes = conMayuscula(nombrarDias(grupo.map((d) => d.dayOfWeek)))
    const { salida, regreso, reparto } = jornada(primero, tiempos)
    if (reparto <= 0) {
      return `${quienes}: de ${primero.start} a ${primero.end} no queda tiempo de reparto.`
    }
    return (
      `${quienes}: el equipo entra ${aLas(primero.start)}, sale a ruta ${aLas(aHora(salida))} ` +
      `y regresa a más tardar ${aLas(aHora(regreso))} (${duracion(reparto)} de reparto).`
    )
  })
}

/** «No se trabaja: sábado y domingo.», o `null` si se trabaja toda la semana o nunca. */
export function diasLibres(dias: readonly DiaLaborable[]): string | null {
  const libres = [1, 2, 3, 4, 5, 6, 7].filter((n) => !dias.some((d) => d.dayOfWeek === n))
  return libres.length > 0 && libres.length < 7 ? `No se trabaja: ${nombrarDias(libres)}.` : null
}
