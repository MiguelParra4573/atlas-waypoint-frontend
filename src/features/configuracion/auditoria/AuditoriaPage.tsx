import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { fechaHoraLarga } from '../../../shared/tiempo'
import { Combobox } from '../../../shared/ui/Combobox'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { BarraFiltros } from '../../../shared/ui/BarraFiltros'
import { SinResultados } from '../../../shared/ui/SinResultados'
import type { Filtro } from '../../../shared/ui/filtros'
import { useFiltros } from '../../../shared/ui/useFiltros'
import { usePaginaDeFiltros } from '../../../shared/ui/usePaginaDeFiltros'
import { Paginador } from '../../../shared/ui/Paginador'
import {
  ACCIONES_AUDITORIA,
  ENTIDADES_AUDITORIA,
  etiquetaAccionAuditoria,
  etiquetaEntidadAuditoria,
} from '../../../shared/ui/etiquetas'
import { CLAVE_USUARIOS, listarUsuarios, type Usuario } from '../acceso/accesoApi'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { listarAuditoria, rutaLegible, textoDetalle, type EntradaAuditoria } from './auditoriaApi'

type Parametro = 'q' | 'entidad' | 'actor' | 'accion' | 'desde' | 'hasta'

function filtrosDeAuditoria(
  usuarios: readonly Usuario[],
  estado: { cargando: boolean; fallo: boolean; reintentar: () => void },
): Filtro<Parametro>[] {
  return [
    { tipo: 'busqueda', param: 'q', etiqueta: 'Buscar por correo o referencia' },
    {
      tipo: 'opciones',
      param: 'entidad',
      etiqueta: 'Entidad',
      sinFiltro: 'Todas',
      opciones: ENTIDADES_AUDITORIA.map((e) => ({
        valor: e,
        etiqueta: etiquetaEntidadAuditoria(e),
      })),
    },
    {
      tipo: 'opciones',
      param: 'accion',
      etiqueta: 'Acción',
      sinFiltro: 'Todas',
      opciones: ACCIONES_AUDITORIA.map((a) => ({ valor: a, etiqueta: etiquetaAccionAuditoria(a) })),
    },
    { tipo: 'rango', desde: 'desde', hasta: 'hasta', etiqueta: 'Fecha' },
    {
      tipo: 'lista',
      param: 'actor',
      etiqueta: 'Actor',
      secundario: true,
      nombreDe: (id) => usuarios.find((u) => u.id === id)?.fullName,
      control: (campo) => (
        <Combobox
          {...campo}
          opciones={usuarios.map((u) => ({
            valor: u.id,
            etiqueta: u.fullName,
            detalle: u.active ? u.email : `${u.email} · Inactivo`,
          }))}
          alCambiar={(o) => campo.alCambiar(o?.valor ?? null)}
          placeholder="Todos"
          textoVacio="Ningún usuario coincide"
          cargando={estado.cargando}
          error={estado.fallo ? 'No se pudieron cargar los usuarios.' : null}
          alReintentar={estado.reintentar}
        />
      ),
    },
  ]
}

const COLUMNAS: Columna<EntradaAuditoria>[] = [
  { id: 'fecha', encabezado: 'Fecha (Quito)', celda: (e) => fechaHoraLarga(e.at) },
  {
    id: 'actor',
    encabezado: 'Actor',
    celda: (e) => <span className="aud__actor">{e.actorEmail ?? 'Sistema'}</span>,
  },
  { id: 'accion', encabezado: 'Acción', celda: (e) => etiquetaAccionAuditoria(e.action) },
  { id: 'entidad', encabezado: 'Entidad', celda: (e) => etiquetaEntidadAuditoria(e.entityType) },
  {
    id: 'solicitud',
    encabezado: 'Solicitud',
    celda: (e) => (
      <code className="aud__codigo">
        {e.httpMethod} {rutaLegible(e.path)} · {e.status}
      </code>
    ),
  },
  {
    id: 'detalle',
    encabezado: 'Detalle',
    celda: (e) => <code className="aud__codigo">{textoDetalle(e.detail)}</code>,
  },
]

export function AuditoriaPage() {
  const usuarios = useQuery({
    queryKey: CLAVE_USUARIOS,
    queryFn: ({ signal }) => listarUsuarios({ signal }),
  })
  const vista = useFiltros(
    filtrosDeAuditoria(usuarios.data ?? [], {
      cargando: usuarios.isPending,
      fallo: usuarios.isError,
      reintentar: () => void usuarios.refetch(),
    }),
  )
  const { q, entidad, actor, accion, desde, hasta } = vista.valores
  const filtros = {
    q: q ?? '',
    entityType: entidad ?? '',
    actorId: actor ?? '',
    action: accion ?? '',
    desde: desde ?? '',
    hasta: hasta ?? '',
  }
  const invalido = Boolean(vista.errores.desde)

  const consulta = useQuery({
    queryKey: ['auditoria', filtros, vista.pagina, vista.tamano],
    queryFn: () => listarAuditoria({ ...filtros, pagina: vista.pagina, tamano: vista.tamano }),
    enabled: !invalido,
    placeholderData: keepPreviousData,
  })
  const total = consulta.data?.total ?? 0
  const pagina = usePaginaDeFiltros(vista, consulta.isFetching ? undefined : consulta.data?.total)

  return (
    <PaginaConfiguracion subtitulo="Solo lectura.">
      <BarraFiltros
        filtrado={vista}
        etiqueta="Filtrar auditoría"
        resultados={consulta.data?.total}
        unidad={['registro', 'registros']}
      />
      {consulta.isError ? (
        <p role="alert">No se pudo cargar la auditoría.</p>
      ) : consulta.data && total === 0 ? (
        <SinResultados
          filtrado={vista.hayFiltros}
          alLimpiar={vista.limpiar}
          sinCoincidencias="Ningún registro coincide con los filtros"
        >
          <p className="a-h2">Todavía no hay registros</p>
        </SinResultados>
      ) : (
        <DataTable
          etiqueta="Auditoría"
          columnas={COLUMNAS}
          filas={consulta.data?.items ?? []}
          clave={(e) => e.id}
          cargando={consulta.isPending && !invalido}
        />
      )}
      <Paginador pagina={pagina} total={consulta.isError ? 0 : total} onCambio={vista.irA} />
    </PaginaConfiguracion>
  )
}
