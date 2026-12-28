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
import { Paginador } from '../../../shared/ui/Paginador'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { TipoPanel } from './TipoPanel'
import { CLAVE_TIPOS, cambiarActivoTipo, listarTipos, type TipoVehiculo } from './tiposApi'
import { Boton } from '../../../shared/ui/Boton'

const FILTROS: readonly Filtro<'q' | 'estado'>[] = [
  { tipo: 'busqueda', param: 'q', etiqueta: 'Buscar por nombre o código' },
  filtroDeActivos('estado', { porDefecto: 'activos' }),
]

function columnasTipos(
  onEditar: (t: TipoVehiculo) => void,
  onCambiar: (t: TipoVehiculo) => void,
): Columna<TipoVehiculo>[] {
  return [
    { id: 'codigo', encabezado: 'Código', celda: (t) => <code>{t.code}</code> },
    { id: 'nombre', encabezado: 'Nombre', celda: (t) => <strong>{t.name}</strong> },
    {
      id: 'estado',
      encabezado: 'Estado',
      celda: (t) => (
        <span className={`a-badge ${t.active ? 'is-ok' : 'is-ne'}`}>
          {t.active ? 'Activo' : 'Inactivo'}
        </span>
      ),
    },
    {
      id: 'acciones',
      encabezado: 'Acciones',
      alinear: 'derecha',
      celda: (t) => (
        <span className="cfgacciones">
          <Boton
            icono="editar"
            tamano="sm"
            aria-label={`Editar ${t.name}`}
            onClick={() => onEditar(t)}
          >
            Editar
          </Boton>
          <Boton
            icono={t.active ? 'darDeBaja' : 'reintentar'}
            tamano="sm"
            aria-label={`${t.active ? 'Dar de baja' : 'Reactivar'} ${t.name}`}
            onClick={() => onCambiar(t)}
          >
            {t.active ? 'Dar de baja' : 'Reactivar'}
          </Boton>
        </span>
      ),
    },
  ]
}

export function TiposVehiculoPage() {
  const cliente = useQueryClient()
  const { avisar } = useToast()
  const consulta = useQuery({ queryKey: CLAVE_TIPOS, queryFn: listarTipos })
  const vista = useFiltros(FILTROS)
  const { q, estado } = vista.valores
  const [editando, setEditando] = useState<TipoVehiculo | null | undefined>(undefined)
  const [aCambiar, setACambiar] = useState<TipoVehiculo | null>(null)
  /** Mensaje del 409 al dar de baja un tipo con vehículos no retirados. */
  const [conflicto, setConflicto] = useState<string | null>(null)

  const tipos = useMemo(() => consulta.data ?? [], [consulta.data])
  const filtrados = tipos.filter(
    (t) => pasaActivo(t.active, estado, 'activos') && coincideTexto(q, t.name, t.code),
  )
  const pag = useListaPaginada(vista, consulta.data && filtrados)

  const cambiar = useMutation({
    mutationFn: (t: TipoVehiculo) => cambiarActivoTipo(t.code, !t.active),
    onSuccess: async (t) => {
      await cliente.invalidateQueries({ queryKey: CLAVE_TIPOS })
      avisar(`Tipo "${t.name}" ${t.active ? 'reactivado' : 'dado de baja'}`)
      setACambiar(null)
    },
    onError: (e) => setConflicto(erroresDeFormulario(e).general ?? 'No se pudo cambiar el estado'),
  })

  function cerrarDialogo() {
    setACambiar(null)
    setConflicto(null)
  }

  const titulo = conflicto
    ? 'No se puede dar de baja'
    : aCambiar?.active
      ? 'Dar de baja el tipo'
      : 'Reactivar el tipo'

  return (
    <PaginaConfiguracion
      subtitulo="Se eligen al crear o editar un vehículo."
      acciones={
        <Boton icono="crear" variante="primaria" onClick={() => setEditando(null)}>
          Nuevo tipo
        </Boton>
      }
    >
      <BarraFiltros
        filtrado={vista}
        etiqueta="Filtrar tipos de vehículo"
        resultados={consulta.data ? filtrados.length : undefined}
        unidad={['tipo', 'tipos']}
      />
      {consulta.isError ? (
        <p role="alert">No se pudieron cargar los tipos de vehículo.</p>
      ) : consulta.data && filtrados.length === 0 ? (
        <SinResultados
          filtrado={vista.hayFiltros}
          alLimpiar={vista.limpiar}
          sinCoincidencias="Ningún tipo coincide con los filtros"
        >
          <p className="a-h2">No hay tipos de vehículo activos</p>
        </SinResultados>
      ) : (
        <DataTable
          etiqueta="Tipos de vehículo"
          columnas={columnasTipos(setEditando, setACambiar)}
          filas={pag.visibles}
          clave={(t) => t.code}
          cargando={consulta.isPending}
        />
      )}
      <Paginador pagina={pag.pagina} total={consulta.isError ? 0 : pag.total} onCambio={pag.irA} />
      {editando !== undefined && (
        <TipoPanel
          key={editando?.code ?? 'nuevo'}
          tipo={editando}
          onCerrar={() => setEditando(undefined)}
          onGuardado={(mensaje) => {
            setEditando(undefined)
            avisar(mensaje)
          }}
        />
      )}
      <ConfirmDialog
        abierto={aCambiar !== null}
        titulo={titulo}
        mensaje={
          conflicto ??
          (aCambiar?.active
            ? `"${aCambiar.name}" dejará de ofrecerse en vehículos nuevos. Los vehículos que ya lo tienen lo conservan.`
            : `"${aCambiar?.name ?? ''}" volverá a ofrecerse en el formulario de vehículo.`)
        }
        textoConfirmar={conflicto ? 'Entendido' : aCambiar?.active ? 'Dar de baja' : 'Reactivar'}
        iconoConfirmar={conflicto ? 'confirmar' : aCambiar?.active ? 'darDeBaja' : 'reintentar'}
        peligro={!conflicto && (aCambiar?.active ?? false)}
        procesando={cambiar.isPending}
        onConfirmar={() => (conflicto ? cerrarDialogo() : aCambiar && cambiar.mutate(aCambiar))}
        onCancelar={cerrarDialogo}
      />
    </PaginaConfiguracion>
  )
}
