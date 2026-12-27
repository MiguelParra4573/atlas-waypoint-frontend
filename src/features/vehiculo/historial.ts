import { duracionEnMinutos } from '../../shared/tiempo'
import type { VehicleAlert } from './vehiculoApi'

export const DIAS_RESUMEN = 7

export interface ResumenDeTipo {
  type: string
  veces: number
  /** Cuándo se abrió la más reciente. */
  ultima: string
}

/** La más reciente primero. */
export const porFecha = (a: VehicleAlert, b: VehicleAlert) =>
  Date.parse(b.triggeredAt) - Date.parse(a.triggeredAt)

/** Cuántas veces se abrió cada tipo en los últimos días: el más repetido primero. */
export function resumirSemana(alertas: readonly VehicleAlert[], ahora: number): ResumenDeTipo[] {
  const desde = ahora - DIAS_RESUMEN * 86_400_000
  const porTipo = new Map<string, ResumenDeTipo>()
  for (const a of alertas.filter((x) => Date.parse(x.triggeredAt) >= desde).sort(porFecha)) {
    const resumen = porTipo.get(a.type)
    if (resumen) resumen.veces += 1
    else porTipo.set(a.type, { type: a.type, veces: 1, ultima: a.triggeredAt })
  }
  return [...porTipo.values()].sort((a, b) => b.veces - a.veces)
}

/** Cuánto estuvo abierta una alerta resuelta; `null` si no se puede saber. */
export function cuantoDuro({ triggeredAt, resolvedAt }: VehicleAlert): string | null {
  const ms = Date.parse(resolvedAt ?? '') - Date.parse(triggeredAt)
  if (!(ms >= 0)) return null
  return ms < 60_000 ? 'menos de 1 min' : duracionEnMinutos(ms / 60_000)
}
