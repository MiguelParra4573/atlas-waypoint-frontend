/** Parámetro con el que la torre se abre mirando un vehículo. */
export const PARAM_VEHICULO = 'vehiculo'
/** Parámetro con la alerta que la tarjeta debe mostrar explicada. */
export const PARAM_ALERTA = 'alerta'

/** La torre de control con el mapa acercado al vehículo y su tarjeta fijada. */
export function rutaEnMapa(id: string, alerta?: string): string {
  const parametros = new URLSearchParams({ [PARAM_VEHICULO]: id })
  if (alerta) parametros.set(PARAM_ALERTA, alerta)
  return `/flota?${parametros.toString()}`
}
