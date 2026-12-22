import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useReducer, useState } from 'react'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { useToast } from '../../../shared/ui/useToast'
import { useTienePermiso } from '../../auth/sessionStore'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { AsignarVehiculos } from './AsignarVehiculos'
import {
  ESTADO_INICIAL_EDITOR,
  reducirEditor,
  validarPoligono,
  type Vertice,
} from './editorPoligono'
import { FormularioGeocerca } from './FormularioGeocerca'
import {
  desactivarGeocerca,
  listarGeocercas,
  reactivarGeocerca,
  type Geocerca,
} from './geocercasApi'
import { GeocercasMapa } from './GeocercasMapa'
import './geocercas.css'

/** Qué hace el mapa: solo mirar, dibujar una geocerca nueva o editar los vértices de una. */
type Modo = { tipo: 'ver' } | { tipo: 'nueva' } | { tipo: 'editar'; id: string }

const columnas: Columna<Geocerca>[] = [
  {
    id: 'nombre',
    encabezado: 'Nombre',
    celda: (g) => (
      <>
        {g.name}
        {g.fleetWide && <span className="muted"> · toda la flota</span>}
      </>
    ),
  },
  {
    id: 'limite',
    encabezado: 'Límite',
    celda: (g) => (g.speedLimitKmh === null ? 'Global' : `${g.speedLimitKmh} km/h`),
  },
  {
    id: 'estado',
    encabezado: 'Estado',
    celda: (g) =>
      g.active ? (
        <span className="a-badge is-in">Activa</span>
      ) : (
        <span className="a-badge is-ne">Inactiva</span>
      ),
  },
]

export function GeocercasPage() {
  const { avisar } = useToast()
  const queryClient = useQueryClient()
  const puedeAsignar = useTienePermiso('GESTIONAR_FLOTA')
  const geocercas = useQuery({ queryKey: ['geocercas'], queryFn: listarGeocercas })
  const [modo, setModo] = useState<Modo>({ tipo: 'ver' })
  const [editor, dispatch] = useReducer(reducirEditor, ESTADO_INICIAL_EDITOR)
  const [seleccionadaId, setSeleccionadaId] = useState<string | null>(null)
  const [panelAbierto, setPanelAbierto] = useState(false)
  const [aDesactivar, setADesactivar] = useState<Geocerca | null>(null)
  const [errorPoligono, setErrorPoligono] = useState<string | null>(null)

  const lista = geocercas.data ?? []
  const seleccionada = lista.find((g) => g.id === seleccionadaId) ?? null
  const dibujando = modo.tipo !== 'ver'
  const editada = modo.tipo === 'editar' ? (lista.find((g) => g.id === modo.id) ?? null) : null

  const desactivar = useMutation({
    mutationFn: desactivarGeocerca,
    onSuccess: async (g) => {
      await queryClient.invalidateQueries({ queryKey: ['geocercas'] })
      avisar(`Geocerca ${g.name} desactivada.`)
    },
    onError: (e) => avisar(e.message, 'error'),
    onSettled: () => setADesactivar(null),
  })

  const reactivar = useMutation({
    mutationFn: reactivarGeocerca,
    onSuccess: async (g) => {
      await queryClient.invalidateQueries({ queryKey: ['geocercas'] })
      avisar(`Geocerca ${g.name} reactivada.`)
    },
    onError: (e) => avisar(e.message, 'error'),
  })

  function nueva() {
    setSeleccionadaId(null)
    dispatch({ tipo: 'vaciar' })
    setErrorPoligono(null)
    setModo({ tipo: 'nueva' })
  }

  function editarVertices(g: Geocerca) {
    dispatch({ tipo: 'cargar', vertices: g.polygon })
    setErrorPoligono(null)
    setModo({ tipo: 'editar', id: g.id })
  }

  function terminar() {
    dispatch({ tipo: 'vaciar' })
    setErrorPoligono(null)
    setPanelAbierto(false)
    setModo({ tipo: 'ver' })
  }

  function continuar() {
    const problema = validarPoligono(editor)
    setErrorPoligono(problema)
    if (!problema) setPanelAbierto(true)
  }

  function alAgregar(vertice: Vertice) {
    setErrorPoligono(null)
    dispatch({ tipo: 'agregar', vertice })
  }

  function alGuardar(g: Geocerca) {
    setSeleccionadaId(g.id)
    terminar()
  }

  return (
    <PaginaConfiguracion
      subtitulo="Zonas por las que se vigila a los vehículos. Dibuja el polígono en el mapa."
      acciones={
        <button type="button" className="a-btn a-btn--primary" disabled={dibujando} onClick={nueva}>
          <span className="i i-20 i-plus" aria-hidden="true" />
          Nueva geocerca
        </button>
      }
    >
      {geocercas.isError && <p role="alert">No se pudieron cargar las geocercas.</p>}
      <div className="geo">
        <div className="geo__mapa">
          {dibujando && (
            <div className="geo__barra" role="toolbar" aria-label="Editor de polígono">
              <p className="geo__ayuda">
                {modo.tipo === 'nueva'
                  ? 'Haz clic en el mapa para agregar vértices. '
                  : `Editando ${editada?.name ?? ''}. `}
                Arrastra un vértice para moverlo o haz clic en él para quitarlo.
                {errorPoligono && (
                  <>
                    {' '}
                    <strong role="alert">{errorPoligono}</strong>
                  </>
                )}
              </p>
              <button
                type="button"
                className="a-btn a-btn--secondary a-btn--sm"
                disabled={editor.vertices.length === 0}
                onClick={() => dispatch({ tipo: 'deshacer' })}
              >
                Deshacer último
              </button>
              <button
                type="button"
                className="a-btn a-btn--secondary a-btn--sm"
                disabled={editor.cerrado || editor.vertices.length < 3}
                onClick={() => dispatch({ tipo: 'cerrar' })}
              >
                Cerrar polígono
              </button>
              <button type="button" className="a-btn a-btn--secondary a-btn--sm" onClick={terminar}>
                Cancelar
              </button>
              <button type="button" className="a-btn a-btn--primary a-btn--sm" onClick={continuar}>
                {modo.tipo === 'nueva' ? 'Guardar geocerca' : 'Guardar cambios'}
              </button>
            </div>
          )}
          <div className="geo__lienzo">
            <GeocercasMapa
              geocercas={lista}
              seleccionadaId={seleccionadaId}
              editadaId={editada?.id ?? null}
              dibujando={dibujando}
              vertices={editor.vertices}
              cerrado={editor.cerrado}
              onSeleccionar={setSeleccionadaId}
              onClicMapa={alAgregar}
              onMoverVertice={(indice, vertice) => dispatch({ tipo: 'mover', indice, vertice })}
              onEliminarVertice={(indice) => dispatch({ tipo: 'eliminar', indice })}
            />
          </div>
          <div className="geo__leyenda">
            <span>
              <span className="geo__muestra" />
              Activa
            </span>
            <span>
              <span className="geo__muestra geo__muestra--inactiva" />
              Inactiva
            </span>
          </div>
        </div>

        <div className="geo__lateral">
          <DataTable
            etiqueta="Geocercas"
            columnas={columnas}
            filas={lista}
            clave={(g) => g.id}
            seleccionada={seleccionadaId}
            {...(!dibujando && { onSeleccionar: (g: Geocerca) => setSeleccionadaId(g.id) })}
            cargando={geocercas.isPending}
            vacio="Aún no hay geocercas. Crea la primera con «Nueva geocerca»."
          />
          {seleccionada && !dibujando && (
            <section className="a-card geo__detalle" aria-label={`Detalle de ${seleccionada.name}`}>
              <h2 className="a-h2">{seleccionada.name}</h2>
              <dl className="geo__datos">
                <dt>Estado</dt>
                <dd>{seleccionada.active ? 'Activa' : 'Inactiva'}</dd>
                <dt>Límite</dt>
                <dd>
                  {seleccionada.speedLimitKmh === null
                    ? 'Global'
                    : `${seleccionada.speedLimitKmh} km/h`}
                </dd>
                <dt>Alcance</dt>
                <dd>{seleccionada.fleetWide ? 'Toda la flota' : 'Vehículos asignados'}</dd>
                <dt>Vértices</dt>
                <dd>{seleccionada.polygon.length}</dd>
              </dl>
              <div className="geo__detalle-acciones">
                <button
                  type="button"
                  className="a-btn a-btn--secondary"
                  onClick={() => editarVertices(seleccionada)}
                >
                  Editar
                </button>
                {!seleccionada.active && (
                  <button
                    type="button"
                    className="a-btn a-btn--secondary"
                    disabled={reactivar.isPending}
                    onClick={() => reactivar.mutate(seleccionada.id)}
                  >
                    Reactivar
                  </button>
                )}
                {seleccionada.active && (
                  <button
                    type="button"
                    className="a-btn a-btn--secondary"
                    onClick={() => setADesactivar(seleccionada)}
                  >
                    Desactivar
                  </button>
                )}
              </div>
              {puedeAsignar && seleccionada.active && !seleccionada.fleetWide && (
                <AsignarVehiculos key={seleccionada.id} geocerca={seleccionada} />
              )}
            </section>
          )}
        </div>
      </div>

      {panelAbierto && (
        <FormularioGeocerca
          editada={editada}
          vertices={editor.vertices}
          onCerrar={() => setPanelAbierto(false)}
          onGuardada={alGuardar}
        />
      )}
      <ConfirmDialog
        abierto={aDesactivar !== null}
        titulo="Desactivar geocerca"
        mensaje={`${aDesactivar?.name ?? ''} dejará de vigilar a los vehículos. Esta acción no se puede deshacer desde la pantalla.`}
        textoConfirmar="Desactivar"
        peligro
        procesando={desactivar.isPending}
        onConfirmar={() => aDesactivar && desactivar.mutate(aDesactivar.id)}
        onCancelar={() => setADesactivar(null)}
      />
    </PaginaConfiguracion>
  )
}
