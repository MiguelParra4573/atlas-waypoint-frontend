import { apiFetch } from '../../../shared/api/http'

export const TAMANO_AUDITORIA = 50

/** `AuditEntryResponse` del backend. */
export interface EntradaAuditoria {
  id: string
  actorId: string | null
  actorEmail: string | null
  action: string
  entityType: string
  entityId: string | null
  httpMethod: string
  path: string
  status: number
  at: string
  detail: unknown
}

export interface PaginaAuditoria {
  items: EntradaAuditoria[]
  page: number
  size: number
  total: number
}

export interface FiltrosAuditoria {
  entityType: string
  actorId: string
  /** `YYYY-MM-DD` en la zona de Quito; vacío = sin límite. */
  desde: string
  hasta: string
  pagina: number
}

/** Instante UTC de un día de Quito (Ecuador no tiene horario de verano: UTC-5 fijo). */
export function instanteQuito(dia: string, finDeDia: boolean): string {
  return new Date(`${dia}T${finDeDia ? '23:59:59.999' : '00:00:00.000'}-05:00`).toISOString()
}

export function listarAuditoria(f: FiltrosAuditoria): Promise<PaginaAuditoria> {
  const q = new URLSearchParams({ page: String(f.pagina), size: String(TAMANO_AUDITORIA) })
  if (f.entityType) q.set('entityType', f.entityType)
  if (f.actorId) q.set('actorId', f.actorId)
  if (f.desde) q.set('desde', instanteQuito(f.desde, false))
  if (f.hasta) q.set('hasta', instanteQuito(f.hasta, true))
  return apiFetch<PaginaAuditoria>(`/audit?${q.toString()}`)
}

/** El `detail` del backend es un objeto JSON o nulo: se muestra como texto. */
export function textoDetalle(detail: unknown): string {
  if (detail === null || detail === undefined) return '—'
  return typeof detail === 'string' ? detail : JSON.stringify(detail)
}
