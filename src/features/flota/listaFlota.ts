import { coincideTexto } from '../../shared/ui/filtrosComunes'
import type { VehiculoEnVivo, VehicleStatus } from './types'

export type FiltroEstado = VehicleStatus | 'TODOS'

/** Un vehículo de baja no está en la operación: solo se ve pidiéndolo con su filtro. */
export const esOperativo = (v: { status: string }): boolean => v.status !== 'DECOMMISSIONED'

/**
 * Filtra por estado y por placa (sin mirar mayúsculas, guiones ni espacios), ordenado por placa.
 * `TODOS` son los operativos.
 */
export function filtrarVehiculos(
  vehiculos: VehiculoEnVivo[],
  busqueda: string,
  estado: FiltroEstado,
): VehiculoEnVivo[] {
  return vehiculos
    .filter(
      (v) =>
        (estado === 'TODOS' ? esOperativo(v) : v.status === estado) &&
        coincideTexto(busqueda, v.plate),
    )
    .sort((a, b) => a.plate.localeCompare(b.plate))
}

/** Sin posición desde hace más de este tiempo, el vehículo se considera sin señal. */
export const SIN_SENAL_MS = 5 * 60_000

/** Milisegundos desde la última posición; `null` si la marca de tiempo no es válida. */
export function antiguedadMs(ts: string, ahora: number): number | null {
  const t = Date.parse(ts)
  return Number.isNaN(t) ? null : Math.max(0, ahora - t)
}

export function tieneSenal(v: Pick<VehiculoEnVivo, 'ts'>, ahora: number): boolean {
  const edad = antiguedadMs(v.ts, ahora)
  return edad !== null && edad <= SIN_SENAL_MS
}

/** "hace 2 s", "hace 3 min", "hace 1 h", "hace 2 días"; `sinDato` si la marca no es válida. */
export function haceCuanto(ts: string, ahora: number, sinDato = 'sin posición'): string {
  const edad = antiguedadMs(ts, ahora)
  if (edad === null) return sinDato
  const s = Math.floor(edad / 1000)
  if (s < 60) return `hace ${s} s`
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`
  if (s < 86_400) return `hace ${Math.floor(s / 3600)} h`
  const dias = Math.floor(s / 86_400)
  return `hace ${dias} ${dias === 1 ? 'día' : 'días'}`
}

export function contarPorEstado(
  vehiculos: readonly VehiculoEnVivo[],
): Record<FiltroEstado, number> {
  const conteos: Record<FiltroEstado, number> = {
    TODOS: 0,
    ACTIVE: 0,
    IDLE: 0,
    MAINTENANCE: 0,
    DECOMMISSIONED: 0,
  }
  for (const v of vehiculos) {
    conteos[v.status] += 1
    if (esOperativo(v)) conteos.TODOS += 1
  }
  return conteos
}

/** Estilo del marcador y de su leyenda: color del diseño por estado; sin señal, anillo punteado. */
export function estiloMarcador(status: VehicleStatus, conSenal: boolean) {
  if (!conSenal) {
    return { color: '#5A626D', fillColor: '#FFFFFF', fillOpacity: 1, weight: 2, dashArray: '2 3' }
  }
  switch (status) {
    case 'ACTIVE':
      return { color: '#FFFFFF', fillColor: '#4C7BAA', fillOpacity: 1, weight: 2 }
    case 'IDLE':
      return { color: '#3F8A6C', fillColor: '#FFFFFF', fillOpacity: 1, weight: 3 }
    case 'MAINTENANCE':
      return { color: '#FFFFFF', fillColor: '#9A7A35', fillOpacity: 1, weight: 2 }
    case 'DECOMMISSIONED':
      return { color: '#FFFFFF', fillColor: '#737C88', fillOpacity: 1, weight: 2 }
  }
}
