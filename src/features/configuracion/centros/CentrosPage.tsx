import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { BarraFiltros } from '../../../shared/ui/BarraFiltros'
import { SinResultados } from '../../../shared/ui/SinResultados'
import type { Filtro } from '../../../shared/ui/filtros'
import { coincideTexto, filtroDeActivos, pasaActivo } from '../../../shared/ui/filtrosComunes'
import { useFiltros } from '../../../shared/ui/useFiltros'
import { useListaPaginada } from '../../../shared/ui/usePaginaDeFiltros'
import { useToast } from '../../../shared/ui/useToast'
import { useTienePermiso } from '../../auth/sessionStore'
import { Paginador } from '../../../shared/ui/Paginador'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { CentroPanel } from './CentroPanel'
import { CLAVE_CENTROS, cambiarActivoCentro, listarCentros, type Centro } from './centrosApi'
import { Boton } from '../../../shared/ui/Boton'

const FILTROS: readonly Filtro<'q' | 'estado'>[] = [
  { tipo: 'busqueda', param: 'q', etiqueta: 'Buscar por nombre o dirección' },
  filtroDeActivos('estado', { porDefecto: 'activos' }),
]

function columnasCentros(
  puedeEditar: boolean,
  onEditar: (c: Centro) => void,
  onCambiar: (c: Centro) => void,
): Columna<Centro>[] {
  const base: Columna<Centro>[] = [
    { id: 'nombre', encabezado: 'Nombre', celda: (c) => <strong>{c.name}</strong> },
    { id: 'direccion', encabezado: 'Dirección', celda: (c) => c.address ?? '—' },
    {
      id: 'coordenadas',
      encabezado: 'Coordenadas',
      celda: (c) => `${c.lat.toFixed(5)}, ${c.lon.toFixed(5)}`,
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
  ]
  if (!puedeEditar) return base
  return [
    ...base,
    {
      id: 'acciones',
      encabezado: 'Acciones',
      alinear: 'derecha',
      celda: (c) => (
        <span className="cfgacciones">
          <Boton
            icono="editar"
            tamano="sm"
            aria-label={`Editar ${c.name}`}
            onClick={() => onEditar(c)}
          >
            Editar
          </Boton>
          <Boton
            icono={c.active ? 'darDeBaja' : 'reintentar'}
            tamano="sm"
            aria-label={`${c.active ? 'Dar de baja' : 'Reactivar'} ${c.name}`}
            onClick={() => onCambiar(c)}
          >
            {c.active ? 'Dar de baja' : 'Reactivar'}
          </Boton>
        </span>
      ),
    },
  ]
}

export function CentrosPage() {
  const cliente = useQueryClient()
  const { avisar } = useToast()
  const puedeEditar = useTienePermiso('GESTIONAR_ENTREGAS')
  const consulta = useQuery({ queryKey: CLAVE_CENTROS, queryFn: listarCentros })
  const vista = useFiltros(FILTROS)
  // `undefined` = panel cerrado; `null` = alta; con centro = edición.
  const [editando, setEditando] = useState<Centro | null | undefined>(undefined)
  const [aCambiar, setACambiar] = useState<Centro | null>(null)

  const centros = useMemo(() => consulta.data ?? [], [consulta.data])
  const { q, estado } = vista.valores
  const filtrados = centros.filter(
    (c) => pasaActivo(c.active, estado, 'activos') && coincideTexto(q, c.name, c.address),
  )
  const pag = useListaPaginada(vista, consulta.data && filtrados)

  const cambiar = useMutation({
    mutationFn: (c: Centro) => cambiarActivoCentro(c.id, !c.active),
    onSuccess: async (c) => {
      await cliente.invalidateQueries({ queryKey: CLAVE_CENTROS })
      avisar(`Centro "${c.name}" ${c.active ? 'reactivado' : 'dado de baja'}`)
      setACambiar(null)
    },
    onError: (e) => {
      avisar(erroresDeFormulario(e).general ?? 'No se pudo cambiar el estado', 'error')
      setACambiar(null)
    },
  })

  return (
    <PaginaConfiguracion
      subtitulo="Sirven de origen de las entregas."
      acciones={
        puedeEditar && (
          <Boton icono="crear" variante="primaria" onClick={() => setEditando(null)}>
            Nuevo centro
          </Boton>
        )
      }
    >
      <BarraFiltros
        filtrado={vista}
        etiqueta="Filtrar centros"
        resultados={consulta.data ? filtrados.length : undefined}
        unidad={['centro', 'centros']}
      />
      {consulta.isError ? (
        <p role="alert">No se pudieron cargar los centros de distribución.</p>
      ) : consulta.data && filtrados.length === 0 ? (
        <SinResultados
          filtrado={vista.hayFiltros}
          alLimpiar={vista.limpiar}
          sinCoincidencias="Ningún centro coincide con los filtros"
        >
          <p className="a-h2">No hay centros activos</p>
        </SinResultados>
      ) : (
        <DataTable
          etiqueta="Centros de distribución"
          columnas={columnasCentros(puedeEditar, setEditando, setACambiar)}
          filas={pag.visibles}
          clave={(c) => c.id}
          cargando={consulta.isPending}
        />
      )}
      <Paginador pagina={pag.pagina} total={consulta.isError ? 0 : pag.total} onCambio={pag.irA} />
      {editando !== undefined && (
        <CentroPanel
          key={editando?.id ?? 'nuevo'}
          centro={editando}
          onCerrar={() => setEditando(undefined)}
          onGuardado={(mensaje) => {
            setEditando(undefined)
            avisar(mensaje)
          }}
        />
      )}
      <ConfirmDialog
        abierto={aCambiar !== null}
        titulo={aCambiar?.active ? 'Dar de baja el centro' : 'Reactivar el centro'}
        mensaje={
          aCambiar?.active
            ? `"${aCambiar.name}" no se podrá elegir como origen en entregas nuevas. Las entregas que ya lo usan lo conservan.`
            : `"${aCambiar?.name ?? ''}" volverá a poder elegirse como origen.`
        }
        textoConfirmar={aCambiar?.active ? 'Dar de baja' : 'Reactivar'}
        iconoConfirmar={aCambiar?.active ? 'darDeBaja' : 'reintentar'}
        peligro={aCambiar?.active ?? false}
        procesando={cambiar.isPending}
        onConfirmar={() => aCambiar && cambiar.mutate(aCambiar)}
        onCancelar={() => setACambiar(null)}
      />
    </PaginaConfiguracion>
  )
}
