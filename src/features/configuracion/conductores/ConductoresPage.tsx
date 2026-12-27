import { useMemo, useState } from 'react'
import { esApiError } from '../../../shared/api/problem'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { FilterChips } from '../../../shared/ui/FilterChips'
import { useToast } from '../../../shared/ui/useToast'
import { Paginador } from '../../../shared/ui/Paginador'
import { usePaginaEnPantalla } from '../../../shared/ui/usePaginacion'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { AsignarVehiculoPanel } from './AsignarVehiculoPanel'
import type { Conductor } from './conductoresApi'
import {
  useConductores,
  useDesactivarConductor,
  useLiberarVehiculo,
  useReactivarConductor,
} from './conductoresQueries'
import { ConductorPanel } from './ConductorPanel'
import { Boton } from '../../../shared/ui/Boton'

type Filtro = 'TODOS' | 'ACTIVOS' | 'INACTIVOS'

interface Acciones {
  onEditar: (c: Conductor) => void
  onAsignar: (c: Conductor) => void
  onLiberar: (c: Conductor) => void
  onCambiarActivo: (c: Conductor) => void
}

function columnasConductores({ onEditar, onAsignar, onLiberar, onCambiarActivo }: Acciones) {
  const columnas: Columna<Conductor>[] = [
    { id: 'nombre', encabezado: 'Nombre', celda: (c) => <strong>{c.fullName}</strong> },
    { id: 'documento', encabezado: 'Documento', celda: (c) => c.document ?? '—' },
    {
      id: 'vehiculo',
      encabezado: 'Vehículo',
      sinCorte: true,
      celda: (c) => c.plate ?? '—',
    },
    {
      id: 'estado',
      encabezado: 'Estado',
      celda: (c) => (
        <span className={`a-badge ${c.active ? 'is-ok' : 'is-ne'}`}>
          {c.active ? 'Activo' : 'Inactivo'}
        </span>
      ),
    },
    {
      id: 'acciones',
      encabezado: 'Acciones',
      alinear: 'derecha',
      celda: (c) => (
        <span className="cfgacciones">
          <Boton
            icono="editar"
            tamano="sm"
            aria-label={`Editar ${c.fullName}`}
            onClick={() => onEditar(c)}
          >
            Editar
          </Boton>
          {c.active && (
            <>
              <Boton
                icono="asignar"
                tamano="sm"
                aria-label={`Asignar vehículo a ${c.fullName}`}
                onClick={() => onAsignar(c)}
              >
                Asignar vehículo
              </Boton>
              <Boton
                icono="liberar"
                tamano="sm"
                aria-label={`Liberar vehículo de ${c.fullName}`}
                onClick={() => onLiberar(c)}
              >
                Liberar
              </Boton>
            </>
          )}
          <Boton
            icono={c.active ? 'darDeBaja' : 'reintentar'}
            tamano="sm"
            aria-label={`${c.active ? 'Desactivar' : 'Reactivar'} ${c.fullName}`}
            onClick={() => onCambiarActivo(c)}
          >
            {c.active ? 'Desactivar' : 'Reactivar'}
          </Boton>
        </span>
      ),
    },
  ]
  return columnas
}

export function ConductoresPage() {
  const { data, isPending, isError } = useConductores()
  const desactivar = useDesactivarConductor()
  const reactivar = useReactivarConductor()
  const liberar = useLiberarVehiculo()
  const { avisar } = useToast()
  const [filtro, setFiltro] = useState<Filtro>('TODOS')
  const [editando, setEditando] = useState<Conductor | null | undefined>(undefined)
  const [asignando, setAsignando] = useState<Conductor | null>(null)
  const [liberando, setLiberando] = useState<Conductor | null>(null)
  const [cambiando, setCambiando] = useState<Conductor | null>(null)

  const conductores = useMemo(() => data ?? [], [data])
  const activos = conductores.filter((c) => c.active).length
  const visibles = conductores.filter(
    (c) => filtro === 'TODOS' || (filtro === 'ACTIVOS') === c.active,
  )
  const pag = usePaginaEnPantalla(data && visibles, filtro)

  async function ejecutar(accion: () => Promise<unknown>, exito: string, falla: string) {
    try {
      await accion()
      avisar(exito)
    } catch (e) {
      avisar(esApiError(e) ? e.message : falla, 'error')
    }
  }

  async function confirmarCambio() {
    if (!cambiando) return
    const c = cambiando
    if (c.active) {
      await ejecutar(
        () => desactivar.mutateAsync(c.id),
        `Conductor ${c.fullName} desactivado`,
        'No se pudo desactivar',
      )
    } else {
      await ejecutar(
        () => reactivar.mutateAsync(c.id),
        `Conductor ${c.fullName} reactivado`,
        'No se pudo reactivar',
      )
    }
    setCambiando(null)
  }

  async function confirmarLiberar() {
    if (!liberando) return
    const c = liberando
    await ejecutar(
      () => liberar.mutateAsync(c.id),
      `Vehículo liberado de ${c.fullName}`,
      'No se pudo liberar el vehículo',
    )
    setLiberando(null)
  }

  const columnas = columnasConductores({
    onEditar: setEditando,
    onAsignar: setAsignando,
    onLiberar: setLiberando,
    onCambiarActivo: setCambiando,
  })

  return (
    <PaginaConfiguracion
      subtitulo={`${conductores.length} conductores`}
      acciones={
        <Boton icono="crear" variante="primaria" onClick={() => setEditando(null)}>
          Nuevo conductor
        </Boton>
      }
    >
      <div className="cfgbarra">
        <FilterChips
          etiqueta="Filtrar por estado"
          opciones={[
            { valor: 'TODOS', etiqueta: 'Todos', conteo: conductores.length },
            { valor: 'ACTIVOS', etiqueta: 'Activos', conteo: activos },
            { valor: 'INACTIVOS', etiqueta: 'Inactivos', conteo: conductores.length - activos },
          ]}
          valor={filtro}
          onCambio={setFiltro}
        />
      </div>
      {isError ? (
        <p role="alert">No se pudieron cargar los conductores.</p>
      ) : (
        <DataTable
          etiqueta="Conductores"
          columnas={columnas}
          filas={pag.visibles}
          clave={(c) => c.id}
          cargando={isPending}
          vacio="Ningún conductor coincide"
        />
      )}
      <Paginador pagina={pag.pagina} total={isError ? 0 : pag.total} onCambio={pag.irA} />
      {editando !== undefined && (
        <ConductorPanel
          key={editando?.id ?? 'nuevo'}
          conductor={editando}
          onCerrar={() => setEditando(undefined)}
          onGuardado={(mensaje) => {
            setEditando(undefined)
            avisar(mensaje)
          }}
        />
      )}
      {asignando && (
        <AsignarVehiculoPanel
          conductor={asignando}
          onCerrar={() => setAsignando(null)}
          onGuardado={(mensaje) => {
            setAsignando(null)
            avisar(mensaje)
          }}
        />
      )}
      <ConfirmDialog
        abierto={cambiando !== null}
        titulo={cambiando?.active ? 'Desactivar conductor' : 'Reactivar conductor'}
        mensaje={
          cambiando?.active
            ? `${cambiando.fullName} quedará inactivo y se liberará su vehículo asignado. El historial se conserva.`
            : `${cambiando?.fullName ?? ''} volverá a estar disponible para asignaciones.`
        }
        textoConfirmar={cambiando?.active ? 'Desactivar' : 'Reactivar'}
        iconoConfirmar={cambiando?.active ? 'darDeBaja' : 'reintentar'}
        peligro={cambiando?.active ?? false}
        procesando={desactivar.isPending || reactivar.isPending}
        onConfirmar={() => void confirmarCambio()}
        onCancelar={() => setCambiando(null)}
      />
      <ConfirmDialog
        abierto={liberando !== null}
        titulo="Liberar vehículo"
        mensaje={`Se terminará la asignación vigente de ${liberando?.fullName ?? ''}.`}
        textoConfirmar="Liberar"
        iconoConfirmar="liberar"
        procesando={liberar.isPending}
        onConfirmar={() => void confirmarLiberar()}
        onCancelar={() => setLiberando(null)}
      />
    </PaginaConfiguracion>
  )
}
