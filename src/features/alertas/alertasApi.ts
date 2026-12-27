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

/** Un vehículo con sus alertas abiertas, como lo entrega `GET /alerts/inbox`. */
export interface VehiculoEnBandeja {
  vehicleId: string
  plate: string
  vehicleStatus: string
  driverName: string | null
  maxSeverity: string
  openCount: number
  unacknowledgedCount: number
  lastTriggeredAt: string | null
  alerts: Alert[]
}

export interface Bandeja {
  items: VehiculoEnBandeja[]
  page: number
  size: number
  /** Cuenta vehículos, no alertas. */
  total: number
  /** Totales de toda la consulta filtrada. */
  openAlerts: number
  unacknowledgedAlerts: number
}

export interface ConsultaBandeja {
  type: string | null
  severity: string | null
  status: string | null
  q: string
  page: number
  size: number
}

export function listarBandeja({ page, size, ...filtros }: ConsultaBandeja): Promise<Bandeja> {
  const params = new URLSearchParams()
  for (const [nombre, valor] of Object.entries(filtros)) if (valor) params.set(nombre, valor)
  params.set('page', String(page))
  params.set('size', String(size))
  return apiFetch<Bandeja>(`/alerts/inbox?${params.toString()}`)
}

/** Lo máximo que admite una petición de `POST /alerts/acknowledge`. */
export const LOTE_RECONOCER = 200

export interface ResultadoReconocimiento {
  /** Los ids que el servidor confirmó. */
  confirmadas: string[]
  reconocidas: number
  /** Inexistentes o que ya no estaban activas. */
  omitidas: number
  /** Las que no se llegaron a reconocer porque una petición falló. */
  pendientes: number
  error: Error | null
}

/**
 * Reconoce cualquier cantidad de alertas, en lotes y de uno en uno. Si un lote falla no sigue, y
 * cuenta lo que ya quedó hecho: nunca rechaza.
 */
export async function reconocerAlertas(ids: readonly string[]): Promise<ResultadoReconocimiento> {
  const resultado: ResultadoReconocimiento = {
    confirmadas: [],
    reconocidas: 0,
    omitidas: 0,
    pendientes: 0,
    error: null,
  }
  for (let desde = 0; desde < ids.length; desde += LOTE_RECONOCER) {
    try {
      // En serie a propósito: un lote que falla detiene los siguientes.
      // oxlint-disable-next-line no-await-in-loop
      const lote = await apiFetch<{ acknowledged: string[]; skipped: string[] }>(
        '/alerts/acknowledge',
        { method: 'POST', json: { ids: ids.slice(desde, desde + LOTE_RECONOCER) } },
      )
      resultado.confirmadas.push(...lote.acknowledged)
      resultado.reconocidas += lote.acknowledged.length
      resultado.omitidas += lote.skipped.length
    } catch (error) {
      resultado.pendientes = ids.length - desde
      resultado.error = error instanceof Error ? error : new Error('Inténtalo de nuevo.')
      break
    }
  }
  return resultado
}
