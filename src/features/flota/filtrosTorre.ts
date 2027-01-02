import { opcionesDe } from '../../shared/ui/catalogo'
import type { Filtro } from '../../shared/ui/filtros'

export type ParametroDeLaTorre = 'q' | 'estado' | 'sinsenal' | 'pico'

/**
 * Sin estado elegido se ven los operativos: los de baja solo pidiéndolos. Todos menos la búsqueda se
 * eligen en los totales del panel, que además dicen cuántos hay.
 */
export const FILTROS_TORRE: readonly Filtro<ParametroDeLaTorre>[] = [
  { tipo: 'busqueda', param: 'q', etiqueta: 'Buscar placa' },
  {
    tipo: 'opciones',
    param: 'estado',
    etiqueta: 'Estado',
    opciones: opcionesDe('vehiculo'),
    propio: true,
  },
  { tipo: 'siNo', param: 'sinsenal', etiqueta: 'Sin señal', propio: true },
  { tipo: 'siNo', param: 'pico', etiqueta: 'Con pico y placa hoy', propio: true },
]

/** Solo lo de estos filtros, como texto para recordarlo; el resto de la dirección no es suyo. */
export function consultaDeLaTorre(direccion: URLSearchParams): string {
  const propios = new URLSearchParams()
  for (const filtro of FILTROS_TORRE) {
    if (filtro.tipo === 'rango') continue
    const valor = direccion.get(filtro.param)
    if (valor) propios.set(filtro.param, valor)
  }
  return propios.toString()
}
