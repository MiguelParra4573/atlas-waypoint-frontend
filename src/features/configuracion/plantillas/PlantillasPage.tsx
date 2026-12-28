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
import { PlantillaPanel } from './PlantillaPanel'
import {
  CLAVE_PLANTILLAS,
  cambiarActivoPlantilla,
  listarPlantillas,
  type Plantilla,
} from './plantillasApi'
import { Boton } from '../../../shared/ui/Boton'

const FILTROS: readonly Filtro<'q' | 'estado'>[] = [
  { tipo: 'busqueda', param: 'q', etiqueta: 'Buscar plantillas' },
  filtroDeActivos('estado', { porDefecto: 'activos', femenino: true }),
]

function columnasPlantillas(
  onEditar: (p: Plantilla) => void,
  onCambiar: (p: Plantilla) => void,
): Columna<Plantilla>[] {
  return [
    { id: 'nombre', encabezado: 'Nombre', celda: (p) => <strong>{p.name}</strong> },
    {
      id: 'horario',
      encabezado: 'Horario',
      celda: (p) => `${p.startTime.slice(0, 5)} – ${p.endTime.slice(0, 5)}`,
    },
    {
      id: 'estado',
      encabezado: 'Estado',
      celda: (p) => (
        <span className={`a-badge ${p.active ? 'is-ok' : 'is-ne'}`}>
          {p.active ? 'Activa' : 'Inactiva'}
        </span>
      ),
    },
    {
      id: 'acciones',
      encabezado: 'Acciones',
      alinear: 'derecha',
      celda: (p) => (
        <span className="cfgacciones">
          <Boton
            icono="editar"
            tamano="sm"
            aria-label={`Editar ${p.name}`}
            onClick={() => onEditar(p)}
          >
            Editar
          </Boton>
          <Boton
            icono={p.active ? 'darDeBaja' : 'reintentar'}
            tamano="sm"
            aria-label={`${p.active ? 'Dar de baja' : 'Reactivar'} ${p.name}`}
            onClick={() => onCambiar(p)}
          >
            {p.active ? 'Dar de baja' : 'Reactivar'}
          </Boton>
        </span>
      ),
    },
  ]
}

export function PlantillasPage() {
  const cliente = useQueryClient()
  const { avisar } = useToast()
  const consulta = useQuery({ queryKey: CLAVE_PLANTILLAS, queryFn: listarPlantillas })
  const vista = useFiltros(FILTROS)
  const [editando, setEditando] = useState<Plantilla | null | undefined>(undefined)
  const [aCambiar, setACambiar] = useState<Plantilla | null>(null)

  const plantillas = useMemo(() => consulta.data ?? [], [consulta.data])
  const { q, estado } = vista.valores
  const filtrados = plantillas.filter(
    (p) => pasaActivo(p.active, estado, 'activos') && coincideTexto(q, p.name),
  )
  const pag = useListaPaginada(vista, consulta.data && filtrados)

  const cambiar = useMutation({
    mutationFn: (p: Plantilla) => cambiarActivoPlantilla(p.id, !p.active),
    onSuccess: async (p) => {
      await cliente.invalidateQueries({ queryKey: CLAVE_PLANTILLAS })
      avisar(`Plantilla "${p.name}" ${p.active ? 'reactivada' : 'dada de baja'}`)
      setACambiar(null)
    },
    onError: (e) => {
      avisar(erroresDeFormulario(e).general ?? 'No se pudo cambiar el estado', 'error')
      setACambiar(null)
    },
  })

  return (
    <PaginaConfiguracion
      subtitulo="Fijan el horario de una entrega con solo elegir el día."
      acciones={
        <Boton icono="crear" variante="primaria" onClick={() => setEditando(null)}>
          Nueva plantilla
        </Boton>
      }
    >
      <BarraFiltros
        filtrado={vista}
        etiqueta="Filtrar plantillas"
        resultados={consulta.data ? filtrados.length : undefined}
        unidad={['plantilla', 'plantillas']}
      />
      {consulta.isError ? (
        <p role="alert">No se pudieron cargar las plantillas.</p>
      ) : consulta.data && filtrados.length === 0 ? (
        <SinResultados
          filtrado={vista.hayFiltros}
          alLimpiar={vista.limpiar}
          sinCoincidencias="Ninguna plantilla coincide con los filtros"
        >
          <p className="a-h2">No hay plantillas activas</p>
        </SinResultados>
      ) : (
        <DataTable
          etiqueta="Plantillas de ventana"
          columnas={columnasPlantillas(setEditando, setACambiar)}
          filas={pag.visibles}
          clave={(p) => p.id}
          cargando={consulta.isPending}
        />
      )}
      <Paginador pagina={pag.pagina} total={consulta.isError ? 0 : pag.total} onCambio={pag.irA} />
      {editando !== undefined && (
        <PlantillaPanel
          key={editando?.id ?? 'nueva'}
          plantilla={editando}
          onCerrar={() => setEditando(undefined)}
          onGuardado={(mensaje) => {
            setEditando(undefined)
            avisar(mensaje)
          }}
        />
      )}
      <ConfirmDialog
        abierto={aCambiar !== null}
        titulo={aCambiar?.active ? 'Dar de baja la plantilla' : 'Reactivar la plantilla'}
        mensaje={
          aCambiar?.active
            ? `"${aCambiar.name}" no se podrá elegir en entregas nuevas.`
            : `"${aCambiar?.name ?? ''}" volverá a poder elegirse en entregas nuevas.`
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
