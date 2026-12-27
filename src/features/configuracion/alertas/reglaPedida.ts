import { LARGO_MAXIMO } from '../../../shared/validacion'

/** Lo que otra pantalla puede pedir que venga puesto al abrir «Nueva regla». */
export interface ReglaPedida {
  condicion: 'ZONE_ENTRY'
  geofenceId: string
  nombre: string
}

export const PARAMETROS_DE_REGLA_PEDIDA = ['nueva', 'zona', 'nombre'] as const

export const RUTA_REGLAS = '/configuracion/reglas-de-alerta'

export function enlaceNuevaReglaDeZona(geofenceId: string, zona: string): string {
  const nombre = `Entrada a ${zona}`.slice(0, LARGO_MAXIMO.nombre)
  return `${RUTA_REGLAS}?${new URLSearchParams({ nueva: 'ZONE_ENTRY', zona: geofenceId, nombre })}`
}

export function leerReglaPedida(params: URLSearchParams): ReglaPedida | null {
  const geofenceId = params.get('zona')
  if (params.get('nueva') !== 'ZONE_ENTRY' || !geofenceId) return null
  return { condicion: 'ZONE_ENTRY', geofenceId, nombre: params.get('nombre') ?? '' }
}
