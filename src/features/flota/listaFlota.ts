import type { VehiculoEnVivo, VehicleStatus } from './types'

export type FiltroEstado = VehicleStatus | 'TODOS'

/** Filtra por estado y por placa (sin distinguir mayúsculas), ordenado por placa. */
export function filtrarVehiculos(
  vehiculos: VehiculoEnVivo[],
  busqueda: string,
  estado: FiltroEstado,
): VehiculoEnVivo[] {
  const texto = busqueda.trim().toLowerCase()
  return vehiculos
    .filter(
      (v) => (estado === 'TODOS' || v.status === estado) && v.plate.toLowerCase().includes(texto),
    )
    .sort((a, b) => a.plate.localeCompare(b.plate))
}

export const COLOR_POR_ESTADO: Record<VehicleStatus, string> = {
  ACTIVE: '#16a34a',
  IDLE: '#6b7280',
  MAINTENANCE: '#d97706',
  DECOMMISSIONED: '#dc2626',
}
