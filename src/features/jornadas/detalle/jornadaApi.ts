import { apiFetch } from '../../../shared/api/http'
import { esApiError } from '../../../shared/api/problem'
import type { Jornada } from '../types'

export const claveDeJornada = (id: string) => ['jornada', id] as const

/** Un identificador mal escrito responde 400: para quien mira es lo mismo que no existir. */
export const noExiste = (error: unknown) =>
  esApiError(error) && (error.status === 404 || error.status === 400)

const rutaDe = (id: string) => `/workdays/${encodeURIComponent(id)}`

export const obtenerJornada = (id: string) => apiFetch<Jornada>(rutaDe(id))
