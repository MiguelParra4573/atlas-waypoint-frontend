import { apiFetch } from '../../../shared/api/http'
import { listarTodas } from '../listarTodas'

export const CLAVE_PLANTILLAS = ['configuracion', 'plantillas'] as const

/** `DeliveryWindowTemplateResponse`: las horas llegan como `HH:mm`. */
export interface Plantilla {
  id: string
  name: string
  startTime: string
  endTime: string
  active: boolean
}

export interface DatosPlantilla {
  name: string
  startTime: string
  endTime: string
}

export const listarPlantillas = () =>
  listarTodas<Plantilla>('/delivery-window-templates?active=all')

export const crearPlantilla = (datos: DatosPlantilla) =>
  apiFetch<Plantilla>('/delivery-window-templates', { method: 'POST', json: datos })

export const editarPlantilla = (id: string, datos: DatosPlantilla) =>
  apiFetch<Plantilla>(`/delivery-window-templates/${id}`, { method: 'PUT', json: datos })

export const cambiarActivoPlantilla = (id: string, active: boolean) =>
  apiFetch<Plantilla>(`/delivery-window-templates/${id}`, { method: 'PATCH', json: { active } })
