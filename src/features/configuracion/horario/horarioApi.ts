import { apiFetch } from '../../../shared/api/http'

export interface DiaLaborable {
  /** ISO: 1 = lunes … 7 = domingo. */
  dayOfWeek: number
  /** `HH:mm`. */
  start: string
  end: string
}

/** Cuerpo de los `PUT`. Un día ausente de `days` no es laborable. */
export interface DatosHorario {
  days: DiaLaborable[]
  loadMinutes: number
  closingMarginMinutes: number
  /** `null` = sin pausa. */
  breakMinutes: number | null
  noticeMinutes: number
  serviceMinutes: number
}

export interface Horario extends DatosHorario {
  /** `null` es el horario general de la empresa. */
  centerId: string | null
}

export const CLAVE_HORARIOS = ['configuracion', 'horarios'] as const

export const listarHorarios = () => apiFetch<Horario[]>('/work-schedules')

const rutaDe = (centerId: string | null) =>
  centerId === null ? '/work-schedules/default' : `/work-schedules/centers/${centerId}`

export const guardarHorario = (centerId: string | null, datos: DatosHorario) =>
  apiFetch<Horario>(rutaDe(centerId), { method: 'PUT', json: datos })

/** El centro vuelve a usar el horario general. */
export const quitarHorarioDeCentro = (centerId: string) =>
  apiFetch<void>(rutaDe(centerId), { method: 'DELETE' })
