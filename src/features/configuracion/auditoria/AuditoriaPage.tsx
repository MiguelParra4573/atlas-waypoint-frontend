import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { fechaHoraLarga } from '../../../shared/tiempo'
import { Combobox } from '../../../shared/ui/Combobox'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { Field, Input, Select } from '../../../shared/ui/Field'
import { Paginador } from '../../../shared/ui/Paginador'
import { usePaginacion } from '../../../shared/ui/usePaginacion'
import {
  ENTIDADES_AUDITORIA,
  etiquetaAccionAuditoria,
  etiquetaEntidadAuditoria,
} from '../../../shared/ui/etiquetas'
import { validarFechaIso } from '../../../shared/validacion'
import { type Usuario } from '../acceso/accesoApi'
import { listarTodas } from '../listarTodas'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { listarAuditoria, rutaLegible, textoDetalle, type EntradaAuditoria } from './auditoriaApi'

const SIN_FILTROS = { entityType: '', actorId: '', desde: '', hasta: '' }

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
  const [filtros, setFiltros] = useState(SIN_FILTROS)
  const paginacion = usePaginacion(JSON.stringify(filtros))
  const usuarios = useQuery({
    queryKey: ['configuracion', 'usuarios-todos'],
    queryFn: ({ signal }) => listarTodas<Usuario>('/users', { signal }),
  })

  const errorDesde =
    filtros.desde === '' ? null : validarFechaIso(filtros.desde, 'La fecha inicial')
  const errorHasta = filtros.hasta === '' ? null : validarFechaIso(filtros.hasta, 'La fecha final')
  const errorRango =
    !errorDesde && !errorHasta && filtros.desde && filtros.hasta && filtros.desde > filtros.hasta
      ? 'La fecha inicial no puede ser posterior a la final'
      : null
  const invalido = Boolean(errorDesde ?? errorHasta ?? errorRango)

  const consulta = useQuery({
    queryKey: ['auditoria', filtros, paginacion.pagina, paginacion.tamano],
    queryFn: () =>
      listarAuditoria({ ...filtros, pagina: paginacion.pagina, tamano: paginacion.tamano }),
    enabled: !invalido,
    placeholderData: keepPreviousData,
  })

  function filtrar(cambio: Partial<typeof SIN_FILTROS>) {
    setFiltros((f) => ({ ...f, ...cambio }))
  }

  const total = consulta.data?.total ?? 0
  const pagina = paginacion.limitar(consulta.isFetching ? undefined : consulta.data?.total)

  return (
    <PaginaConfiguracion subtitulo={`${total} registros. Solo lectura.`}>
      <div className="cfgbarra">
        <Field etiqueta="Entidad">
          {(p) => (
            <Select
              {...p}
              value={filtros.entityType}
              onChange={(e) => filtrar({ entityType: e.target.value })}
            >
              <option value="">Todas</option>
              {ENTIDADES_AUDITORIA.map((e) => (
                <option key={e} value={e}>
                  {etiquetaEntidadAuditoria(e)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field etiqueta="Actor">
          {(p) => (
            <Combobox
              {...p}
              opciones={(usuarios.data ?? []).map((u) => ({
                valor: u.id,
                etiqueta: u.fullName,
                detalle: u.active ? u.email : `${u.email} · Inactivo`,
              }))}
              valor={filtros.actorId || null}
              alCambiar={(o) => filtrar({ actorId: o?.valor ?? '' })}
              placeholder="Todos"
              textoVacio="Ningún usuario coincide"
              cargando={usuarios.isPending}
              error={usuarios.isError ? 'No se pudieron cargar los usuarios.' : null}
              alReintentar={() => void usuarios.refetch()}
            />
          )}
        </Field>
        <Field etiqueta="Desde" error={errorDesde ?? errorRango}>
          {(p) => (
            <Input
              {...p}
              type="date"
              value={filtros.desde}
              onChange={(e) => filtrar({ desde: e.target.value })}
            />
          )}
        </Field>
        <Field etiqueta="Hasta" error={errorHasta}>
          {(p) => (
            <Input
              {...p}
              type="date"
              value={filtros.hasta}
              onChange={(e) => filtrar({ hasta: e.target.value })}
            />
          )}
        </Field>
      </div>
      {consulta.isError ? (
        <p role="alert">No se pudo cargar la auditoría.</p>
      ) : (
        <DataTable
          etiqueta="Auditoría"
          columnas={COLUMNAS}
          filas={consulta.data?.items ?? []}
          clave={(e) => e.id}
          cargando={consulta.isPending && !invalido}
          vacio="Sin registros para estos filtros."
        />
      )}
      <Paginador pagina={pagina} total={consulta.isError ? 0 : total} onCambio={paginacion.irA} />
    </PaginaConfiguracion>
  )
}
