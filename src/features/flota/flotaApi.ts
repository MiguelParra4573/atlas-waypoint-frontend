import { apiFetch } from '../../shared/api/http'
import type { UltimaPosicion, VehiculoPagina, VehiculoResumen } from './types'

export function pedirSnapshot(): Promise<UltimaPosicion[]> {
  return apiFetch<UltimaPosicion[]>('/fleet/snapshot')
}

/** Catálogo de vehículos (placa y estado), que el snapshot no trae. */
export async function pedirVehiculos(): Promise<VehiculoResumen[]> {
  const pagina = await apiFetch<VehiculoPagina>('/vehicles?page=0&size=200')
  return pagina.items
}
