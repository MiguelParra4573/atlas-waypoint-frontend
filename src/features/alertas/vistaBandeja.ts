import { opcionesDe } from '../../shared/ui/catalogo'
import type { Filtro } from '../../shared/ui/filtros'
import { useFiltros } from '../../shared/ui/useFiltros'

/** Nombres en la dirección: `?tipo=SPEEDING&gravedad=HIGH&estado=ACTIVE&placa=PBA&pagina=2`. */
const FILTROS: readonly Filtro<'placa' | 'tipo' | 'gravedad' | 'estado'>[] = [
  { tipo: 'busqueda', param: 'placa', etiqueta: 'Buscar por placa' },
  {
    tipo: 'opciones',
    param: 'tipo',
    etiqueta: 'Tipo',
    sinFiltro: 'Todos los tipos',
    opciones: opcionesDe('tipoAlerta'),
  },
  {
    tipo: 'opciones',
    param: 'gravedad',
    etiqueta: 'Gravedad',
    sinFiltro: 'Todas',
    opciones: opcionesDe('gravedad'),
  },
  {
    tipo: 'opciones',
    param: 'estado',
    etiqueta: 'Estado',
    // Las resueltas no están en la bandeja.
    opciones: opcionesDe('estadoAlerta', ['ACTIVE', 'ACKNOWLEDGED']),
  },
]

/** Filtros, búsqueda y página de la bandeja, guardados en la dirección. */
export const useVistaBandeja = () => useFiltros(FILTROS)
