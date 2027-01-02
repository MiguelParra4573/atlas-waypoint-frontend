import { apiFetch } from '../../shared/api/http'
import type { AvisosDeJornada, ResumenJornada } from './types'

/** Las jornadas entre dos días de Quito, ambos incluidos (máximo 31), por fecha y placa. */
export function listarJornadas(desde: string, hasta: string): Promise<ResumenJornada[]> {
  return apiFetch<ResumenJornada[]>(`/workdays?${new URLSearchParams({ from: desde, to: hasta })}`)
}

export function pedirAvisos(): Promise<AvisosDeJornada> {
  return apiFetch<AvisosDeJornada>('/workday-notices/current')
}
