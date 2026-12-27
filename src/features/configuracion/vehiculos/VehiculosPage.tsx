import { useState } from 'react'
import { esApiError } from '../../../shared/api/problem'
import { fechaLegible, hoyEnQuito } from '../../../shared/tiempo'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { FilterChips } from '../../../shared/ui/FilterChips'
import { codigosDe, entradaDe } from '../../../shared/ui/catalogo'
import { Paginador } from '../../../shared/ui/Paginador'
import { usePaginacion } from '../../../shared/ui/usePaginacion'
import { useToast } from '../../../shared/ui/useToast'
import { useValorDiferido } from '../../../shared/ui/useValorDiferido'
import { useTiposDeVehiculo } from '../alertas/useTiposDeVehiculo'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { puedeDarseDeBaja, type EstadoVehiculo, type Vehiculo } from './vehiculosApi'
import { useDarDeBajaVehiculo, usePaginaVehiculos } from './vehiculosQueries'
import { VehiculoPanel } from './VehiculoPanel'
import { Boton } from '../../../shared/ui/Boton'

/** `OPERATIVOS`: sin estado, el backend omite los retirados. */
type Filtro = 'OPERATIVOS' | EstadoVehiculo
const ESTADOS = codigosDe('vehiculo') as EstadoVehiculo[]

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
  const { nombreDe: nombreTipo } = useTiposDeVehiculo()
  const { avisar } = useToast()
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('OPERATIVOS')
  const q = useValorDiferido(busqueda.trim())
  const paginacion = usePaginacion(JSON.stringify([filtro, q]))
  const { data, isPending, isError, isFetching } = usePaginaVehiculos({
    ...(filtro !== 'OPERATIVOS' && { status: filtro }),
    q,
    page: paginacion.pagina,
    size: paginacion.tamano,
  })
  const pagina = paginacion.limitar(isFetching ? undefined : data?.total)
  // `undefined` = panel cerrado; `null` = alta; con vehículo = edición.
  const [editando, setEditando] = useState<Vehiculo | null | undefined>(undefined)
  const [aBaja, setABaja] = useState<Vehiculo | null>(null)

  const vehiculos = data?.items ?? []
  const opciones = [
    { valor: 'OPERATIVOS' as Filtro, etiqueta: 'Operativos' },
    ...ESTADOS.map((s) => ({ valor: s as Filtro, etiqueta: entradaDe('vehiculo', s).etiqueta })),
  ]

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
      subtitulo={`${data?.total ?? 0} vehículos`}
      acciones={
        <Boton icono="crear" variante="primaria" onClick={() => setEditando(null)}>
          Nuevo vehículo
        </Boton>
      }
    >
      <div className="cfgbarra">
        <div className="a-search">
          <span className="i i-20 i-search" aria-hidden="true" />
          <input
            className="a-input"
            type="search"
            aria-label="Buscar por placa"
            placeholder="Buscar por placa"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        <FilterChips
          etiqueta="Filtrar por estado"
          opciones={opciones}
          valor={filtro}
          onCambio={setFiltro}
        />
      </div>
      {isError ? (
        <p role="alert">No se pudieron cargar los vehículos.</p>
      ) : (
        <DataTable
          etiqueta="Vehículos"
          columnas={columnasVehiculos(nombreTipo, setEditando, setABaja)}
          filas={vehiculos}
          clave={(v) => v.id}
          cargando={isPending}
          vacio="Ningún vehículo coincide"
        />
      )}
      <Paginador
        pagina={pagina}
        total={isError ? 0 : (data?.total ?? 0)}
        onCambio={paginacion.irA}
      />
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
