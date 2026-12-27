import { apiFetch } from '../../shared/api/http'

export interface Alert {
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

export const TAMANO_PAGINA = 20

export function listarAlertas(page: number): Promise<AlertPage> {
  return apiFetch<AlertPage>(`/alerts?page=${page}&size=${TAMANO_PAGINA}`)
}

export function reconocerAlerta(id: string): Promise<Alert> {
  return apiFetch<Alert>(`/alerts/${id}/acknowledge`, { method: 'POST' })
}
