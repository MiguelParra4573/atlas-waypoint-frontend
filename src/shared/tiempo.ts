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

/** Fecha y hora corta en la zona de la operación, o `—` sin fecha. */
export const fechaHora = (iso: string | null): string =>
  iso ? formatoFechaHora.format(new Date(iso)) : '—'

/** Fecha y hora con segundos en la zona de la operación, o `—` sin fecha. */
export const fechaHoraLarga = (iso: string | null): string =>
  iso ? formatoFechaHoraLarga.format(new Date(iso)) : '—'
