import { apiFetch } from '../../shared/api/http'

/**
 * Por qué se abrió una alerta. Todo es opcional: las alertas antiguas no lo tienen.
 */
export interface MotivoDeAlerta {
  /** km/h en un exceso; minutos en parada, sin señal y entrega retrasada. */
  measuredValue?: number | null
  /** El límite vigente, en la misma unidad. */
  thresholdValue?: number | null
  zoneName?: string | null
  /** Dónde estaba el vehículo al abrirse. */
  lat?: number | null
  lon?: number | null
}

export interface Alert extends MotivoDeAlerta {
  id: string
  vehicleId: string
  deliveryId: string | null
  type: string
  severity: string
  status: string
  triggeredAt: string | null
  lastSeenAt: string | null
  acknowledgedBy: string | null
  acknowledgedAt: string | null
  resolvedAt: string | null
  /** Regla propia que la generó (solo en zona y fuera de horario). Falta en datos antiguos. */
  ruleId?: string | null
  /** Nombre de la regla propia al crear la alerta; `null` o ausente si fue de fábrica. */
  ruleName?: string | null
}

export interface AlertPage {
  items: Alert[]
  page: number
  size: number
  total: number
}

/**
 * La torre pide de una vez lo máximo que el backend entrega: `GET /alerts` no filtra, y entre las
 * primeras 20 pueden no estar las que importan.
 */
export const TAMANO_TORRE = 200

export function listarAlertas(page: number, size: number): Promise<AlertPage> {
  return apiFetch<AlertPage>(`/alerts?page=${page}&size=${size}`)
}

export function reconocerAlerta(id: string): Promise<Alert> {
  return apiFetch<Alert>(`/alerts/${id}/acknowledge`, { method: 'POST' })
}
