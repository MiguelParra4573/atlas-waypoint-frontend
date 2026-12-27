import { apiFetch } from '../../../shared/api/http'

export type ClaseFeriado = 'FERIADO' | 'SUSPENSION'

export interface Feriado {
  id: string
  /** `YYYY-MM-DD`. */
  date: string
  name: string
  kind: ClaseFeriado
}

export type DatosFeriado = Omit<Feriado, 'id'>

/** Prefijo común: invalidarlo refresca todos los años cargados. */
export const CLAVE_FERIADOS = ['configuracion', 'feriados'] as const

export const listarFeriados = (anio: number) => apiFetch<Feriado[]>(`/holidays?year=${anio}`)

export const crearFeriado = (datos: DatosFeriado) =>
  apiFetch<Feriado>('/holidays', { method: 'POST', json: datos })

export const editarFeriado = (id: string, datos: DatosFeriado) =>
  apiFetch<Feriado>(`/holidays/${id}`, { method: 'PUT', json: datos })

export const borrarFeriado = (id: string) => apiFetch<void>(`/holidays/${id}`, { method: 'DELETE' })
