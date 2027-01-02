/**
 * Hora de la operación. Las fechas se muestran siempre en la zona de Quito, no en la del navegador,
 * para que todos los usuarios vean la misma hora que el backend usa en el día operativo de los KPIs.
 */
export const ZONA_OPERACION = 'America/Guayaquil'

const formatoHora = new Intl.DateTimeFormat('es-EC', {
  timeZone: ZONA_OPERACION,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

const formatoHoraCorta = new Intl.DateTimeFormat('es-EC', {
  timeZone: ZONA_OPERACION,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const formatoFechaHora = new Intl.DateTimeFormat('es-EC', {
  timeZone: ZONA_OPERACION,
  dateStyle: 'short',
  timeStyle: 'short',
})

const formatoFechaHoraLarga = new Intl.DateTimeFormat('es-EC', {
  timeZone: ZONA_OPERACION,
  dateStyle: 'short',
  timeStyle: 'medium',
})

/** `HH:mm:ss` en la zona de la operación, o `—` sin fecha. */
export const hora = (iso: string | null): string => (iso ? formatoHora.format(new Date(iso)) : '—')

/** `HH:mm` en la zona de la operación, para horas previstas. */
export const horaCorta = (iso: string): string => formatoHoraCorta.format(new Date(iso))

/** Fecha y hora corta en la zona de la operación, o `—` sin fecha. */
export const fechaHora = (iso: string | null): string =>
  iso ? formatoFechaHora.format(new Date(iso)) : '—'

/** Fecha y hora con segundos en la zona de la operación, o `—` sin fecha. */
export const fechaHoraLarga = (iso: string | null): string =>
  iso ? formatoFechaHoraLarga.format(new Date(iso)) : '—'

/** `45 min`, `2 h`, `1 h 20 min`, `4 días 6 h`: desde un día, los minutos ya no aportan. */
export function duracionEnMinutos(minutos: number): string {
  const total = Math.round(minutos)
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h >= 24) {
    const dias = Math.floor(h / 24)
    const texto = dias === 1 ? '1 día' : `${dias} días`
    return h % 24 === 0 ? texto : `${texto} ${h % 24} h`
  }
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

/*
 * Fechas sin hora (`YYYY-MM-DD`): se tratan como texto. Pasarlas por `Date` las leería como
 * medianoche UTC y en Quito se verían un día antes.
 */
const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
/** Desplazamiento de cada mes para el día de la semana (algoritmo de Sakamoto). */
const DESPLAZAMIENTOS = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4]

/** `1 de enero de 2027`. */
export function fechaLegible(fecha: string): string {
  const [anio, mes = 1, dia] = fecha.split('-').map(Number)
  return `${dia} de ${MESES[mes - 1]} de ${anio}`
}

export function diaSemana(fecha: string): string {
  const [anio = 0, mes = 1, dia = 1] = fecha.split('-').map(Number)
  const a = mes < 3 ? anio - 1 : anio
  const bisiestos = Math.floor(a / 4) - Math.floor(a / 100) + Math.floor(a / 400)
  return DIAS[(a + bisiestos + (DESPLAZAMIENTOS[mes - 1] ?? 0) + dia) % 7] ?? ''
}

/** La fecha `dias` después (o antes, si es negativo). Solo calendario: sin zonas ni horas. */
export function sumarDias(fecha: string, dias: number): string {
  const [anio = 0, mes = 1, dia = 1] = fecha.split('-').map(Number)
  return new Date(Date.UTC(anio, mes - 1, dia + dias)).toISOString().slice(0, 10)
}

const formatoDia = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONA_OPERACION,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** El día de hoy en la zona de la operación, como `YYYY-MM-DD`. */
export function hoyEnQuito(): string {
  const partes = Object.fromEntries(
    formatoDia.formatToParts(new Date()).map((p) => [p.type, p.value]),
  )
  return `${partes.year}-${partes.month}-${partes.day}`
}

/** Ecuador no cambia de hora: Quito está siempre cinco horas detrás de UTC. */
const DESFASE_QUITO = '-05:00'

/**
 * Los instantes que abarcan esos días de Quito, ambos incluidos: desde la medianoche del primero
 * hasta la medianoche que sigue al último (excluida). Lo que no se pide queda en `null`.
 */
export function instantesDeDias(desde: string | null, hasta: string | null) {
  const medianoche = (dia: string) => `${dia}T00:00:00${DESFASE_QUITO}`
  return {
    desde: desde ? medianoche(desde) : null,
    hasta: hasta ? medianoche(sumarDias(hasta, 1)) : null,
  }
}
