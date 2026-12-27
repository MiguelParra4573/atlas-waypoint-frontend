/** Parámetro con el que la torre se abre mirando un vehículo. */
export const PARAM_VEHICULO = 'vehiculo'

/** La torre de control con el mapa acercado al vehículo y su tarjeta fijada. */
export function rutaEnMapa(id: string): string {
  return `/flota?${new URLSearchParams({ [PARAM_VEHICULO]: id }).toString()}`
}
