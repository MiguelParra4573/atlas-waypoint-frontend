import { apiFetch } from '../../../shared/api/http'

/** `PICO_Y_PLACA` llega en la lista pero se configura aparte: su `PUT` genérico da 422. */
export type TipoRegla =
  'SPEEDING' | 'GEOFENCE_EXIT' | 'LONG_STOP' | 'NO_SIGNAL' | 'DELIVERY_DELAYED' | 'PICO_Y_PLACA'
export type SeveridadRegla = 'LOW' | 'MEDIUM' | 'HIGH'

/** Condiciones que admiten una regla propia por tipo de vehículo. */
export const CONDICIONES_PROPIAS = ['SPEEDING', 'LONG_STOP', 'NO_SIGNAL'] as const
export type CondicionPropia = (typeof CONDICIONES_PROPIAS)[number]

/** `AlertRuleResponse`: solo vienen informados los parámetros del tipo de la regla. */
export interface ReglaAlerta {
  id: string | null
  type: TipoRegla
  /** Solo las reglas propias tienen nombre. */
  name: string | null
  deFabrica: boolean
  /** Códigos de tipos de vehículo de una regla propia; vacío en las de fábrica. */
  vehicleTypes: string[]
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

/** Cuerpo de `POST` y `PUT /alert-rules/custom`. En el `PUT` la condición no puede cambiar. */
export interface CuerpoReglaPropia extends CambiosRegla {
  type: CondicionPropia
  name: string
  vehicleTypes: string[]
}

export const crearReglaPropia = (regla: CuerpoReglaPropia) =>
  apiFetch<ReglaAlerta>('/alert-rules/custom', { method: 'POST', json: regla })

export const editarReglaPropia = (id: string, regla: CuerpoReglaPropia) =>
  apiFetch<ReglaAlerta>(`/alert-rules/custom/${id}`, { method: 'PUT', json: regla })

export const borrarReglaPropia = (id: string) =>
  apiFetch<void>(`/alert-rules/custom/${id}`, { method: 'DELETE' })
