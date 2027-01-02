import { opcionesDe } from '../../shared/ui/catalogo'
import type { Filtro } from '../../shared/ui/filtros'

export type ParametroDeJornadas = 'q' | 'estado'

/** Sin estado elegido no se ven las canceladas. El estado se elige solo en los totales. */
export const FILTROS_JORNADAS: readonly Filtro<ParametroDeJornadas>[] = [
  { tipo: 'busqueda', param: 'q', etiqueta: 'Buscar placa' },
  {
    tipo: 'opciones',
    param: 'estado',
    etiqueta: 'Estado',
    opciones: opcionesDe('jornada'),
    propio: true,
  },
]
