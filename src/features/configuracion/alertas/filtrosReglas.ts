import { compactar, palabrasDe } from '../../../shared/ui/buscarEnLista'
import { opcionesDe } from '../../../shared/ui/catalogo'
import { etiquetaTipoAlerta } from '../../../shared/ui/etiquetas'
import type { Filtro } from '../../../shared/ui/filtros'
import type { Fila } from './filas'

export type ParametroDeReglas = 'q' | 'tipo' | 'gravedad' | 'estado' | 'origen'

export const FILTROS_REGLAS: readonly Filtro<ParametroDeReglas>[] = [
  { tipo: 'busqueda', param: 'q', etiqueta: 'Buscar reglas' },
  {
    tipo: 'opciones',
    param: 'tipo',
    etiqueta: 'Tipo',
    opciones: opcionesDe('tipoAlerta'),
  },
  { tipo: 'opciones', param: 'gravedad', etiqueta: 'Gravedad', opciones: opcionesDe('gravedad') },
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
  {
    tipo: 'opciones',
    param: 'origen',
    etiqueta: 'Origen',
    sinFiltro: 'Todas',
    opciones: [
      { valor: 'fabrica', etiqueta: 'De fábrica' },
      { valor: 'propia', etiqueta: 'Propias' },
    ],
  },
]

export function filtrarFilas(
  filas: Fila[],
  valores: Record<ParametroDeReglas, string | null>,
): Fila[] {
  const { q, tipo, gravedad, estado, origen } = valores
  const palabras = palabrasDe(q ?? '')
  return filas.filter((f) => {
    const texto = compactar(
      [f.nombre, etiquetaTipoAlerta(f.tipo), f.condicion, f.aplica].join('\n'),
    )
    return (
      palabras.every((p) => texto.includes(p)) &&
      (!tipo || f.tipo === tipo) &&
      (!gravedad || f.severidad === gravedad) &&
      (!estado || f.activa === (estado === 'activa')) &&
      (!origen || f.deFabrica === (origen === 'fabrica'))
    )
  })
}
