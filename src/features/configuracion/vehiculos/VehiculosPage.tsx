import { useState } from 'react'
import { esApiError } from '../../../shared/api/problem'
import { fechaLegible, hoyEnQuito } from '../../../shared/tiempo'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { BarraFiltros } from '../../../shared/ui/BarraFiltros'
import { SinResultados } from '../../../shared/ui/SinResultados'
import type { Filtro } from '../../../shared/ui/filtros'
import { entradaDe, opcionesDe } from '../../../shared/ui/catalogo'
import { useFiltros } from '../../../shared/ui/useFiltros'
import { usePaginaDeFiltros } from '../../../shared/ui/usePaginaDeFiltros'
import { Paginador } from '../../../shared/ui/Paginador'
import { useToast } from '../../../shared/ui/useToast'
import { useTiposDeVehiculo } from '../alertas/useTiposDeVehiculo'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { puedeDarseDeBaja, type EstadoVehiculo, type Vehiculo } from './vehiculosApi'
import { useDarDeBajaVehiculo, usePaginaVehiculos } from './vehiculosQueries'
import { VehiculoPanel } from './VehiculoPanel'
import { Boton } from '../../../shared/ui/Boton'

/** Sin estado elegido, el backend omite los de baja: es la vista de cada día. */
function filtrosDeVehiculos(
  tipos: readonly { code: string; name: string }[],
): Filtro<'q' | 'estado' | 'tipo' | 'exencion'>[] {
  return [
    { tipo: 'busqueda', param: 'q', etiqueta: 'Buscar por placa' },
    {
      tipo: 'opciones',
      param: 'estado',
      etiqueta: 'Estado',
      sinFiltro: 'Operativos (sin los de baja)',
      opciones: opcionesDe('vehiculo'),
    },
    {
      tipo: 'opciones',
      param: 'tipo',
      etiqueta: 'Tipo',
      opciones: tipos.map((t) => ({ valor: t.code, etiqueta: t.name })),
    },
    {
      tipo: 'opciones',
      param: 'exencion',
      etiqueta: 'Exención de pico y placa',
      sinFiltro: 'Todos',
      secundario: true,
      opciones: [
        { valor: 'con', etiqueta: 'Con exención vigente' },
        { valor: 'sin', etiqueta: 'Sin exención vigente' },
      ],
    },
  ]
}

/** Vigente, o vencida si su último día ya pasó en Quito. */
function marcaExencion({ picoPlacaExemption: e }: Vehiculo) {
  if (!e) return '—'
  const vencida = e.validUntil !== null && e.validUntil < hoyEnQuito()
  return (
    <span title={e.reason}>
      <span className={`a-badge ${vencida ? 'is-ne' : 'is-in'}`}>
        {vencida ? 'Exención vencida' : 'Exento'}
      </span>
      {e.validUntil && <span className="muted"> hasta el {fechaLegible(e.validUntil)}</span>}
    </span>
  )
}

function columnasVehiculos(
  nombreTipo: (codigo: string) => string,
  onEditar: (v: Vehiculo) => void,
  onBaja: (v: Vehiculo) => void,
): Columna<Vehiculo>[] {
  return [
    { id: 'placa', encabezado: 'Placa', sinCorte: true, celda: (v) => <strong>{v.plate}</strong> },
    { id: 'tipo', encabezado: 'Tipo', celda: (v) => nombreTipo(v.type) },
    {
      id: 'capacidad',
      encabezado: 'Capacidad',
      alinear: 'derecha',
      celda: (v) => (v.capacityKg === null ? '—' : `${v.capacityKg.toLocaleString('es')} kg`),
    },
    {
      id: 'estado',
      encabezado: 'Estado',
      celda: (v) => {
        const estado = entradaDe('vehiculo', v.status)
        return <span className={`a-badge is-${estado.tono}`}>{estado.etiqueta}</span>
      },
    },
    { id: 'picoPlaca', encabezado: 'Pico y placa', celda: marcaExencion },
    {
      id: 'acciones',
      encabezado: 'Acciones',
      alinear: 'derecha',
      celda: (v) =>
        v.status === 'DECOMMISSIONED' ? null : (
          <span className="cfgacciones">
            <Boton
              icono="editar"
              tamano="sm"
              aria-label={`Editar ${v.plate}`}
              onClick={() => onEditar(v)}
            >
              Editar
            </Boton>
            <Boton
              icono="darDeBaja"
              tamano="sm"
              aria-label={`Dar de baja ${v.plate}`}
              disabled={!puedeDarseDeBaja(v.status)}
              title={
                puedeDarseDeBaja(v.status) ? undefined : 'Un vehículo activo no se retira directo'
              }
              onClick={() => onBaja(v)}
            >
              Dar de baja
            </Boton>
          </span>
        ),
    },
  ]
}

export function VehiculosPage() {
  const baja = useDarDeBajaVehiculo()
  const { tipos, nombreDe: nombreTipo } = useTiposDeVehiculo()
  const { avisar } = useToast()
  const vista = useFiltros(filtrosDeVehiculos(tipos))
  const { q, estado, tipo, exencion } = vista.valores
  const { data, isPending, isError, isFetching } = usePaginaVehiculos({
    ...(estado && { status: estado as EstadoVehiculo }),
    ...(tipo && { type: tipo }),
    ...(exencion && { picoPlacaExempt: exencion === 'con' }),
    q: q ?? '',
    page: vista.pagina,
    size: vista.tamano,
  })
  const pagina = usePaginaDeFiltros(vista, isFetching ? undefined : data?.total)
  // `undefined` = panel cerrado; `null` = alta; con vehículo = edición.
  const [editando, setEditando] = useState<Vehiculo | null | undefined>(undefined)
  const [aBaja, setABaja] = useState<Vehiculo | null>(null)

  const vehiculos = data?.items ?? []
  async function confirmarBaja() {
    if (!aBaja) return
    try {
      await baja.mutateAsync(aBaja.id)
      avisar(`Vehículo ${aBaja.plate} dado de baja`)
    } catch (e) {
      avisar(esApiError(e) ? e.message : 'No se pudo dar de baja el vehículo', 'error')
    } finally {
      setABaja(null)
    }
  }

  return (
    <PaginaConfiguracion
      acciones={
        <Boton icono="crear" variante="primaria" onClick={() => setEditando(null)}>
          Nuevo vehículo
        </Boton>
      }
    >
      <BarraFiltros
        filtrado={vista}
        etiqueta="Filtrar vehículos"
        resultados={data?.total}
        unidad={['vehículo', 'vehículos']}
      />
      {isError ? (
        <p role="alert">No se pudieron cargar los vehículos.</p>
      ) : data && data.total === 0 ? (
        <SinResultados
          filtrado={vista.hayFiltros}
          alLimpiar={vista.limpiar}
          sinCoincidencias="Ningún vehículo coincide con los filtros"
        >
          <p className="a-h2">No hay vehículos operativos</p>
        </SinResultados>
      ) : (
        <DataTable
          etiqueta="Vehículos"
          columnas={columnasVehiculos(nombreTipo, setEditando, setABaja)}
          filas={vehiculos}
          clave={(v) => v.id}
          cargando={isPending}
        />
      )}
      <Paginador pagina={pagina} total={isError ? 0 : (data?.total ?? 0)} onCambio={vista.irA} />
      {editando !== undefined && (
        <VehiculoPanel
          key={editando?.id ?? 'nuevo'}
          vehiculo={editando}
          onCerrar={() => setEditando(undefined)}
          onGuardado={(mensaje) => {
            setEditando(undefined)
            avisar(mensaje)
          }}
        />
      )}
      <ConfirmDialog
        abierto={aBaja !== null}
        titulo="Dar de baja el vehículo"
        mensaje={`El vehículo ${aBaja?.plate ?? ''} quedará retirado y no se podrá reactivar. Su historial se conserva.`}
        textoConfirmar="Dar de baja"
        iconoConfirmar="darDeBaja"
        peligro
        procesando={baja.isPending}
        onConfirmar={() => void confirmarBaja()}
        onCancelar={() => setABaja(null)}
      />
    </PaginaConfiguracion>
  )
}
