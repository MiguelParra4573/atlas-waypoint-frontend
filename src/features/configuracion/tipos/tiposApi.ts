import { apiFetch } from '../../../shared/api/http'
import { listarTodas } from '../listarTodas'

/** Prefijo común: invalidarlo refresca la pantalla y el select del formulario de vehículo. */
export const CLAVE_TIPOS = ['configuracion', 'tipos'] as const
export const CLAVE_TIPOS_ACTIVOS = ['configuracion', 'tipos', 'activos'] as const

/** `VehicleTypeResponse`: `code` es la clave y lo que guarda cada vehículo en `type`. */
export interface TipoVehiculo {
  code: string
  name: string
  active: boolean
}

export const listarTipos = () => listarTodas<TipoVehiculo>('/vehicle-types?active=all')
export const listarTiposActivos = () => listarTodas<TipoVehiculo>('/vehicle-types?active=true')

export const crearTipo = (datos: { code: string; name: string }) =>
  apiFetch<TipoVehiculo>('/vehicle-types', { method: 'POST', json: datos })

export const editarTipo = (code: string, name: string) =>
  apiFetch<TipoVehiculo>(`/vehicle-types/${encodeURIComponent(code)}`, {
    method: 'PUT',
    json: { name },
  })

export const cambiarActivoTipo = (code: string, active: boolean) =>
  apiFetch<TipoVehiculo>(`/vehicle-types/${encodeURIComponent(code)}`, {
    method: 'PATCH',
    json: { active },
  })
