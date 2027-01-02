import { Combobox, type Opcion } from '../../../shared/ui/Combobox'
import { codigosDe, opcionesDe } from '../../../shared/ui/catalogo'
import type { CampoDeLista, Filtro } from '../../../shared/ui/filtros'

export type ParametroDeEntregas =
  'q' | 'estado' | 'desde' | 'hasta' | 'origen' | 'destino' | 'vehiculo'

export interface ListaDeFiltro {
  opciones: readonly Opcion[]
  cargando: boolean
  error: string | null
  reintentar: () => void
}

function filtroDeLista(
  param: ParametroDeEntregas,
  etiqueta: string,
  lista: ListaDeFiltro,
): Filtro<ParametroDeEntregas> {
  return {
    tipo: 'lista',
    param,
    etiqueta,
    secundario: true,
    nombreDe: (valor) => lista.opciones.find((o) => o.valor === valor)?.etiqueta,
    control: (campo: CampoDeLista) => (
      <Combobox
        {...campo}
        opciones={lista.opciones}
        alCambiar={(o) => campo.alCambiar(o?.valor ?? null)}
        placeholder="Todos"
        cargando={lista.cargando}
        error={lista.error}
        alReintentar={lista.reintentar}
      />
    ),
  }
}

/** El backend todavía no acepta `status=NOT_DELIVERED`: ofrecerlo daría error. */
const ESTADOS_FILTRABLES = codigosDe('entrega').filter((codigo) => codigo !== 'NOT_DELIVERED')

/**
 * Sin estado elegido se ven las que faltan por asignar; al filtrar por un vehículo esa vista no
 * tiene sentido y son todas las suyas.
 */
export function filtrosDeEntregas({
  porVehiculo,
  origenes,
  destinos,
  vehiculos,
}: {
  porVehiculo: boolean
  origenes: ListaDeFiltro
  destinos: ListaDeFiltro
  vehiculos: ListaDeFiltro
}): Filtro<ParametroDeEntregas>[] {
  return [
    { tipo: 'busqueda', param: 'q', etiqueta: 'Buscar por origen, destino o placa' },
    {
      tipo: 'opciones',
      param: 'estado',
      etiqueta: 'Estado',
      sinFiltro: porVehiculo ? 'Todas' : 'Sin vehículo asignado',
      opciones: [
        ...(porVehiculo ? [] : [{ valor: 'todas', etiqueta: 'Todas' }]),
        ...opcionesDe('entrega', ESTADOS_FILTRABLES),
      ],
    },
    { tipo: 'rango', desde: 'desde', hasta: 'hasta', etiqueta: 'Ventana' },
    filtroDeLista('origen', 'Origen', origenes),
    filtroDeLista('destino', 'Destino', destinos),
    filtroDeLista('vehiculo', 'Vehículo', vehiculos),
  ]
}
