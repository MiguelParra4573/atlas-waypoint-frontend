import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { FilterChips } from '../../../shared/ui/FilterChips'
import { useToast } from '../../../shared/ui/useToast'
import { useTienePermiso } from '../../auth/sessionStore'
import { Paginador } from '../../../shared/ui/Paginador'
import { usePaginaEnPantalla } from '../../../shared/ui/usePaginacion'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { CentroPanel } from './CentroPanel'
import { CLAVE_CENTROS, cambiarActivoCentro, listarCentros, type Centro } from './centrosApi'
import { Boton } from '../../../shared/ui/Boton'

type Filtro = 'activos' | 'inactivos' | 'todos'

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
  const [filtro, setFiltro] = useState<Filtro>('activos')
  // `undefined` = panel cerrado; `null` = alta; con centro = edición.
  const [editando, setEditando] = useState<Centro | null | undefined>(undefined)
  const [aCambiar, setACambiar] = useState<Centro | null>(null)

  const centros = useMemo(() => consulta.data ?? [], [consulta.data])
  const activos = centros.filter((c) => c.active).length
  const visibles = centros.filter((c) => filtro === 'todos' || (filtro === 'activos') === c.active)
  const pag = usePaginaEnPantalla(consulta.data && visibles, filtro)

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
      subtitulo={`${activos} centros activos. Sirven de origen de las entregas.`}
      acciones={
        puedeEditar && (
          <Boton icono="crear" variante="primaria" onClick={() => setEditando(null)}>
            Nuevo centro
          </Boton>
        )
      }
    >
      <div className="cfgbarra">
        <FilterChips<Filtro>
          etiqueta="Filtrar por estado"
          valor={filtro}
          onCambio={setFiltro}
          opciones={[
            { valor: 'activos', etiqueta: 'Activos', conteo: activos },
            { valor: 'inactivos', etiqueta: 'Inactivos', conteo: centros.length - activos },
            { valor: 'todos', etiqueta: 'Todos', conteo: centros.length },
          ]}
        />
      </div>
      {consulta.isError ? (
        <p role="alert">No se pudieron cargar los centros de distribución.</p>
      ) : (
        <DataTable
          etiqueta="Centros de distribución"
          columnas={columnasCentros(puedeEditar, setEditando, setACambiar)}
          filas={pag.visibles}
          clave={(c) => c.id}
          cargando={consulta.isPending}
          vacio="Ningún centro coincide."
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
