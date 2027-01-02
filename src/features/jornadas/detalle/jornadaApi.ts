import { apiFetch, conLimite, type ApiRequestInit } from '../../../shared/api/http'
import { esApiError } from '../../../shared/api/problem'
import type { Jornada } from '../types'

export const claveDeJornada = (id: string) => ['jornada', id] as const

/** Un identificador mal escrito responde 400: para quien mira es lo mismo que no existir. */
export const noExiste = (error: unknown) =>
  esApiError(error) && (error.status === 404 || error.status === 400)

const rutaDe = (id: string) => `/workdays/${encodeURIComponent(id)}`

export const obtenerJornada = (id: string, signal?: AbortSignal) =>
  apiFetch<Jornada>(rutaDe(id), signal && { signal })

/** Todo cambio devuelve la jornada entera. Con tope de tiempo: nada queda guardando sin fin. */
const cambiar = (ruta: string, init: ApiRequestInit) =>
  conLimite((signal) => apiFetch<Jornada>(ruta, { ...init, signal }))

export const guardarOrden = (id: string, version: number, stopIds: string[]) =>
  cambiar(`${rutaDe(id)}/order`, { method: 'PUT', json: { version, stopIds } })

export type Paso = 'confirm' | 'reopen' | 'cancel'

export const darPaso = (id: string, paso: Paso, version: number) =>
  cambiar(`${rutaDe(id)}/${paso}`, { method: 'POST', json: { version } })

export const reintentarTrazo = (id: string, version: number) =>
  cambiar(`${rutaDe(id)}/route`, { method: 'POST', json: { version } })

export const cambiarVehiculo = (id: string, version: number, vehicleId: string) =>
  cambiar(`${rutaDe(id)}/vehicle`, { method: 'PUT', json: { version, vehicleId } })

/** Los campos de una fila de la lista pegada; la fecha y la placa son las de la jornada. */
export interface PaqueteNuevo {
  code: string
  recipient: string
  address: string
  cargoKg: string
  windowStart?: string
  windowEnd?: string
  /** Solo si el punto se marcó en el mapa. */
  lat?: number
  lon?: number
}

export const agregarPaquete = (id: string, version: number, paquete: PaqueteNuevo) =>
  cambiar(`${rutaDe(id)}/packages`, { method: 'POST', json: { version, ...paquete } })

export const quitarPaquete = (id: string, version: number, deliveryId: string) =>
  cambiar(`${rutaDe(id)}/packages/${encodeURIComponent(deliveryId)}?version=${version}`, {
    method: 'DELETE',
  })
