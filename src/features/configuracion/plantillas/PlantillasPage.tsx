import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { FilterChips } from '../../../shared/ui/FilterChips'
import { useToast } from '../../../shared/ui/useToast'
import { Paginador } from '../../../shared/ui/Paginador'
import { usePaginaEnPantalla } from '../../../shared/ui/usePaginacion'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { PlantillaPanel } from './PlantillaPanel'
import {
  CLAVE_PLANTILLAS,
  cambiarActivoPlantilla,
  listarPlantillas,
  type Plantilla,
} from './plantillasApi'
import { Boton } from '../../../shared/ui/Boton'

type Filtro = 'activos' | 'inactivos' | 'todos'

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
  const [filtro, setFiltro] = useState<Filtro>('activos')
  const [editando, setEditando] = useState<Plantilla | null | undefined>(undefined)
  const [aCambiar, setACambiar] = useState<Plantilla | null>(null)

  const plantillas = useMemo(() => consulta.data ?? [], [consulta.data])
  const activas = plantillas.filter((p) => p.active).length
  const visibles = plantillas.filter(
    (p) => filtro === 'todos' || (filtro === 'activos') === p.active,
  )
  const pag = usePaginaEnPantalla(consulta.data && visibles, filtro)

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
      subtitulo={`${activas} plantillas activas. Fijan el horario de una entrega con solo elegir el día.`}
      acciones={
        <Boton icono="crear" variante="primaria" onClick={() => setEditando(null)}>
          Nueva plantilla
        </Boton>
      }
    >
      <div className="cfgbarra">
        <FilterChips<Filtro>
          etiqueta="Filtrar por estado"
          valor={filtro}
          onCambio={setFiltro}
          opciones={[
            { valor: 'activos', etiqueta: 'Activas', conteo: activas },
            { valor: 'inactivos', etiqueta: 'Inactivas', conteo: plantillas.length - activas },
            { valor: 'todos', etiqueta: 'Todas', conteo: plantillas.length },
          ]}
        />
      </div>
      {consulta.isError ? (
        <p role="alert">No se pudieron cargar las plantillas.</p>
      ) : (
        <DataTable
          etiqueta="Plantillas de ventana"
          columnas={columnasPlantillas(setEditando, setACambiar)}
          filas={pag.visibles}
          clave={(p) => p.id}
          cargando={consulta.isPending}
          vacio="Ninguna plantilla coincide."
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
