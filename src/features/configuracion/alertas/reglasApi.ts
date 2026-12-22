import { apiFetch } from '../../../shared/api/http'

export type TipoRegla =
  'SPEEDING' | 'GEOFENCE_EXIT' | 'LONG_STOP' | 'NO_SIGNAL' | 'DELIVERY_DELAYED'
export type SeveridadRegla = 'LOW' | 'MEDIUM' | 'HIGH'

/** `AlertRuleResponse`: solo vienen informados los parámetros del tipo de la regla. */
export interface ReglaAlerta {
  type: TipoRegla
  enabled: boolean
  severity: SeveridadRegla
  lecturasDeExceso: number | null
  paradaMinimaS: number | null
  limiteGlobalKmh: number | null
  sinSenalS: number | null
  updatedAt: string | null
  updatedBy: string | null
}

/** Cuerpo del `PUT`: el backend rechaza (422) un parámetro que no es del tipo. */
export interface CambiosRegla {
  enabled: boolean
  severity: SeveridadRegla
  lecturasDeExceso?: number
  limiteGlobalKmh?: number
  paradaMinimaS?: number
  sinSenalS?: number
}

export const CLAVE_REGLAS = ['configuracion', 'reglas-alerta'] as const

export const listarReglas = () => apiFetch<ReglaAlerta[]>('/alert-rules')

export const guardarRegla = (tipo: TipoRegla, cambios: CambiosRegla) =>
  apiFetch<ReglaAlerta>(`/alert-rules/${tipo}`, { method: 'PUT', json: cambios })
