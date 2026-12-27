import { compactar, palabrasDe } from '../../../shared/ui/buscarEnLista'
import { opcionesDe } from '../../../shared/ui/catalogo'
import type { Filtro } from '../../../shared/ui/filtros'
import type { Geocerca } from './geocercasApi'

export type ParametroDeGeocercas = 'q' | 'proposito' | 'estado'

export const FILTROS_GEOCERCAS: readonly Filtro<ParametroDeGeocercas>[] = [
  { tipo: 'busqueda', param: 'q', etiqueta: 'Buscar geocercas' },
  {
    tipo: 'opciones',
    param: 'proposito',
    etiqueta: 'Propósito',
    opciones: opcionesDe('proposito'),
  },
  {
    tipo: 'opciones',
    param: 'estado',
    etiqueta: 'Estado',
    sinFiltro: 'Todas',
    opciones: [
      { valor: 'activa', etiqueta: 'Activas' },
      { valor: 'inactiva', etiqueta: 'Inactivas' },
    ],
  },
]

/**
 * Sobre la lista completa y no en el servidor: el mapa la pinta entera y así la cuenta de
 * resultados y las páginas salen de lo que de verdad hay.
 */
export function filtrarGeocercas(
  lista: Geocerca[],
  { q, proposito, estado }: Record<ParametroDeGeocercas, string | null>,
): Geocerca[] {
  const palabras = palabrasDe(q ?? '')
  return lista.filter(
    (g) =>
      palabras.every((p) => compactar(g.name).includes(p)) &&
      (!proposito || g.purpose === proposito) &&
      (!estado || g.active === (estado === 'activa')),
  )
}
