import { apiFetch } from '../../../shared/api/http'
import { listarTodas, type OpcionesDeCarga } from '../listarTodas'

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

export const listarPlantillas = (opciones?: OpcionesDeCarga) =>
  listarTodas<Plantilla>('/delivery-window-templates?active=all', opciones)

export const crearPlantilla = (datos: DatosPlantilla) =>
  apiFetch<Plantilla>('/delivery-window-templates', { method: 'POST', json: datos })

export const editarPlantilla = (id: string, datos: DatosPlantilla) =>
  apiFetch<Plantilla>(`/delivery-window-templates/${id}`, { method: 'PUT', json: datos })

export const cambiarActivoPlantilla = (id: string, active: boolean) =>
  apiFetch<Plantilla>(`/delivery-window-templates/${id}`, { method: 'PATCH', json: { active } })
