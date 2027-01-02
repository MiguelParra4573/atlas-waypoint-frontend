import { validarHora, validarRangoHorario } from '../../../shared/validacion'
import type { DatosHorario } from './horarioApi'
import { jornada, nombreDia } from './resumen'

export interface DiaBorrador {
  dayOfWeek: number
  trabaja: boolean
  start: string
  end: string
}

export type CampoMinutos =
  'loadMinutes' | 'closingMarginMinutes' | 'breakMinutes' | 'noticeMinutes' | 'serviceMinutes'

/** El horario mientras se edita: los siete días y los minutos tal como están escritos. */
export interface Borrador extends Record<CampoMinutos, string> {
  days: DiaBorrador[]
  conPausa: boolean
}

/** Punto de partida si la empresa todavía no tiene horario general. */
export const HORARIO_PROPUESTO: DatosHorario = {
  days: [1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, start: '08:00', end: '18:00' })),
  loadMinutes: 60,
  closingMarginMinutes: 60,
  breakMinutes: null,
  noticeMinutes: 120,
  serviceMinutes: 5,
}

export function aBorrador(h: DatosHorario): Borrador {
  return {
    days: [1, 2, 3, 4, 5, 6, 7].map((dayOfWeek) => {
      const dia = h.days.find((d) => d.dayOfWeek === dayOfWeek)
      return {
        dayOfWeek,
        trabaja: dia !== undefined,
        // El backend puede mandar los segundos.
        start: dia?.start.slice(0, 5) ?? '',
        end: dia?.end.slice(0, 5) ?? '',
      }
    }),
    conPausa: h.breakMinutes !== null,
    loadMinutes: String(h.loadMinutes),
    closingMarginMinutes: String(h.closingMarginMinutes),
    breakMinutes: String(h.breakMinutes ?? 60),
    noticeMinutes: String(h.noticeMinutes),
    serviceMinutes: String(h.serviceMinutes),
  }
}

export const aDatos = (b: Borrador): DatosHorario => ({
  days: b.days
    .filter((d) => d.trabaja)
    .map(({ dayOfWeek, start, end }) => ({ dayOfWeek, start, end })),
  loadMinutes: Number(b.loadMinutes),
  closingMarginMinutes: Number(b.closingMarginMinutes),
  breakMinutes: b.conPausa ? Number(b.breakMinutes) : null,
  noticeMinutes: Number(b.noticeMinutes),
  serviceMinutes: Number(b.serviceMinutes),
})

const errorDeMinutos = (valor: string) =>
  /^\d+$/.test(valor) ? null : 'Escribe los minutos con un número entero; puede ser 0.'

/**
 * Errores locales. Claves: `days`, `start-N` y `end-N` (N = día ISO), los campos de minutos y
 * `reparto`, que solo se revisa cuando todo lo demás está bien.
 */
export function validarHorario(b: Borrador): Record<string, string | null> {
  const errores: Record<string, string | null> = {
    days: b.days.some((d) => d.trabaja) ? null : 'Marca al menos un día de trabajo.',
    loadMinutes: errorDeMinutos(b.loadMinutes),
    closingMarginMinutes: errorDeMinutos(b.closingMarginMinutes),
    breakMinutes: b.conPausa ? errorDeMinutos(b.breakMinutes) : null,
    noticeMinutes: errorDeMinutos(b.noticeMinutes),
    serviceMinutes: errorDeMinutos(b.serviceMinutes),
  }
  for (const d of b.days.filter((x) => x.trabaja)) {
    errores[`start-${d.dayOfWeek}`] = validarHora(d.start, 'La hora de entrada')
    errores[`end-${d.dayOfWeek}`] =
      validarHora(d.end, 'La hora de salida') ??
      (validarRangoHorario(d.start, d.end) && 'La salida debe ser posterior a la entrada')
  }
  if (Object.values(errores).every((e) => !e)) {
    const datos = aDatos(b)
    const sinTiempo = datos.days.find((d) => jornada(d, datos).reparto <= 0)
    if (sinTiempo) {
      errores.reparto = `La carga, el margen y la pausa no dejan tiempo de reparto el ${nombreDia(sinTiempo.dayOfWeek)}.`
    }
  }
  return errores
}

/**
 * Lleva los `field` del servidor a las claves de {@link validarHorario}. `days[i]…` se refiere a
 * la lista enviada, no a la semana. Lo que no tiene campo en pantalla vuelve como mensaje general.
 */
export function ubicarErrores(campos: Record<string, string>, enviado: DatosHorario) {
  const enPantalla: Record<string, string> = {}
  const sueltos: string[] = []
  const conocidos = [
    'centerId',
    'days',
    'loadMinutes',
    'closingMarginMinutes',
    'breakMinutes',
    'noticeMinutes',
    'serviceMinutes',
  ]
  for (const [campo, mensaje] of Object.entries(campos)) {
    const deDia = /^days\[(\d+)\](?:\.(start|end))?/.exec(campo)
    const dia = deDia ? enviado.days[Number(deDia[1])] : undefined
    if (dia) enPantalla[`${deDia![2] ?? 'end'}-${dia.dayOfWeek}`] = mensaje
    else if (campo.startsWith('days')) enPantalla.days = mensaje
    else if (conocidos.includes(campo)) enPantalla[campo] = mensaje
    else sueltos.push(mensaje)
  }
  return { campos: enPantalla, general: sueltos.join(' ') || null }
}
