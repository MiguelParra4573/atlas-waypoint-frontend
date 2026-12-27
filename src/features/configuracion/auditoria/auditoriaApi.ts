import { apiFetch } from '../../../shared/api/http'
import { etiquetaTipoAlerta } from '../../../shared/ui/etiquetas'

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

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi

/** La ruta de la solicitud sin identificadores. */
export function rutaLegible(path: string): string {
  return path.replace(UUID, '…')
}

/**
 * El `detail` del backend es un objeto JSON o nulo (hoy `{"ref": ...}`, el código de lo que se
 * tocó). Se muestran sus valores legibles, nunca el JSON ni identificadores.
 */
export function textoDetalle(detail: unknown): string {
  const valores = typeof detail === 'object' && detail !== null ? Object.values(detail) : [detail]
  const legibles = valores.filter(
    (v): v is string | number =>
      (typeof v === 'string' && v !== '' && v.search(UUID) === -1) || typeof v === 'number',
  )
  return legibles.map((v) => etiquetaTipoAlerta(String(v))).join(', ') || '—'
}
