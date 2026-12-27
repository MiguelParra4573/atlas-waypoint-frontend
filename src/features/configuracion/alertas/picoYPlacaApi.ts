import { apiFetch } from '../../../shared/api/http'
import type { FranjaPico } from '../../../shared/picoYPlaca'
import type { SeveridadRegla } from './reglasApi'

export const DIAS = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
] as const
export type DiaPico = (typeof DIAS)[number]

export const NOMBRE_DIA: Record<DiaPico, string> = {
  MONDAY: 'Lunes',
  TUESDAY: 'Martes',
  WEDNESDAY: 'Miércoles',
  THURSDAY: 'Jueves',
  FRIDAY: 'Viernes',
  SATURDAY: 'Sábado',
  SUNDAY: 'Domingo',
}

export const MAXIMO_FRANJAS = 6

/** Cuerpo de `PUT /alert-rules/pico-y-placa`. */
export interface DatosPicoYPlaca {
  enabled: boolean
  severity: SeveridadRegla
  geofenceId: string | null
  timeRanges: FranjaPico[]
  /** Solo los días con restricción. */
  digitsByDay: Partial<Record<DiaPico, number[]>>
  excludedVehicleTypes: string[]
}

export interface ConfiguracionPicoYPlaca extends DatosPicoYPlaca {
  updatedAt: string | null
  updatedBy: string | null
}

export const CLAVE_PICO_CONFIG = ['configuracion', 'pico-y-placa'] as const

const RUTA = '/alert-rules/pico-y-placa'

export const leerPicoYPlaca = () => apiFetch<ConfiguracionPicoYPlaca>(RUTA)

export const guardarPicoYPlaca = (datos: DatosPicoYPlaca) =>
  apiFetch<ConfiguracionPicoYPlaca>(RUTA, { method: 'PUT', json: datos })
