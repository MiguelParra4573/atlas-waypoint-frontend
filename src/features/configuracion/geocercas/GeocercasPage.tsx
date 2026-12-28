import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useReducer, useState } from 'react'
import { MarcaDeZona } from '../../../shared/mapa/MarcaDeZona'
import { BarraFiltros } from '../../../shared/ui/BarraFiltros'
import { codigosDe, entradaDe } from '../../../shared/ui/catalogo'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { EtiquetaDeEstado } from '../../../shared/ui/EtiquetaDeEstado'
import { useToast } from '../../../shared/ui/useToast'
import { useTienePermiso } from '../../auth/sessionStore'
import { Paginador } from '../../../shared/ui/Paginador'
import { useFiltros } from '../../../shared/ui/useFiltros'
import { usePaginaDeFiltros } from '../../../shared/ui/usePaginaDeFiltros'
import { BuscadorDeLugares } from '../lugares/BuscadorDeLugares'
import { useLugarElegido } from '../lugares/useLugarElegido'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { AsignarVehiculos } from './AsignarVehiculos'
import {
  ESTADO_INICIAL_EDITOR,
  reducirEditor,
  validarPoligono,
  type Vertice,
} from './editorPoligono'
import { filtrarGeocercas, FILTROS_GEOCERCAS } from './filtrosGeocercas'
import { FormularioGeocerca } from './FormularioGeocerca'
import {
  desactivarGeocerca,
  listarGeocercas,
  reactivarGeocerca,
  REFRESCO_OCUPACION_MS,
  type Geocerca,
} from './geocercasApi'
import { GeocercasMapa } from './GeocercasMapa'
import './geocercas.css'
import { OfertaDeRegla } from './OfertaDeRegla'
import { Boton } from '../../../shared/ui/Boton'

/** Qué hace el mapa: solo mirar, dibujar una geocerca nueva o editar los vértices de una. */
type Modo = { tipo: 'ver' } | { tipo: 'nueva' } | { tipo: 'editar'; id: string }

const columnas: Columna<Geocerca>[] = [
  {
    id: 'nombre',
    encabezado: 'Geocerca',
    celda: (g) => (
      <span className="geo__nombre">
        <span>
          {g.name}
          {g.fleetWide && <span className="muted"> · toda la flota</span>}
        </span>{' '}
        <EtiquetaDeEstado catalogo="proposito" codigo={g.purpose} conIcono />
      </span>
    ),
  },
  {
    id: 'limite',
    encabezado: 'Límite',
    celda: (g) => (g.speedLimitKmh === null ? 'Global' : `${g.speedLimitKmh} km/h`),
  },
  {
    id: 'dentro',
    encabezado: 'Vehículos dentro ahora',
    alinear: 'derecha',
    celda: (g) => g.vehiclesInside ?? '—',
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
  const puedeAlertar = useTienePermiso('GESTIONAR_ALERTAS')
  const geocercas = useQuery({
    queryKey: ['geocercas'],
    queryFn: ({ signal }) => listarGeocercas({ signal }),
    refetchInterval: REFRESCO_OCUPACION_MS,
  })
  const [modo, setModo] = useState<Modo>({ tipo: 'ver' })
  const [editor, dispatch] = useReducer(reducirEditor, ESTADO_INICIAL_EDITOR)
  const [seleccionadaId, setSeleccionadaId] = useState<string | null>(null)
  const [panelAbierto, setPanelAbierto] = useState(false)
  const [aDesactivar, setADesactivar] = useState<Geocerca | null>(null)
  const [errorPoligono, setErrorPoligono] = useState<string | null>(null)
  const [buscado, setBuscado] = useLugarElegido()
  const [conOferta, setConOferta] = useState<Geocerca | null>(null)

  const lista = geocercas.data ?? []
  const vista = useFiltros(FILTROS_GEOCERCAS)
  const { tamano, irA } = vista
  const filtradas = filtrarGeocercas(lista, vista.valores)
  const pagina = usePaginaDeFiltros(vista, geocercas.data ? filtradas.length : undefined)
  const seleccionada = filtradas.find((g) => g.id === seleccionadaId) ?? null
  const dibujando = modo.tipo !== 'ver'
  const editada = modo.tipo === 'editar' ? (lista.find((g) => g.id === modo.id) ?? null) : null
  // La que se edita sigue en el mapa aunque los filtros la dejen fuera.
  const enMapa = editada && !filtradas.includes(editada) ? [...filtradas, editada] : filtradas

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

  /** Elegida en el mapa: la tabla salta a la página donde está. */
  function elegirEnMapa(id: string) {
    setSeleccionadaId(id)
    const posicion = filtradas.findIndex((g) => g.id === id)
    if (posicion >= 0) irA(Math.floor(posicion / tamano), true)
  }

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
    // Que no desaparezca recién guardada porque un filtro puesto no la admite.
    if (filtrarGeocercas([g], vista.valores).length === 0) vista.limpiar()
    setSeleccionadaId(g.id)
    // Al crearla o al cambiar para qué sirve.
    if (puedeAlertar && g.purpose !== editada?.purpose) setConOferta(g)
    terminar()
  }

  return (
    <PaginaConfiguracion
      subtitulo="Zonas por las que se vigila a los vehículos. Dibuja el polígono en el mapa."
      acciones={
        <Boton icono="crear" variante="primaria" disabled={dibujando} onClick={nueva}>
          Nueva geocerca
        </Boton>
      }
    >
      {geocercas.isError && <p role="alert">No se pudieron cargar las geocercas.</p>}
      <BarraFiltros
        filtrado={vista}
        etiqueta="Filtrar geocercas"
        resultados={geocercas.data ? filtradas.length : undefined}
        unidad={['geocerca', 'geocercas']}
      />
      <div className="geo">
        <div className="geo__mapa">
          <div className="geo__buscador">
            <BuscadorDeLugares elegido={buscado} alElegir={setBuscado} />
          </div>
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
              <Boton
                icono="deshacer"
                tamano="sm"
                disabled={editor.vertices.length === 0}
                onClick={() => dispatch({ tipo: 'deshacer' })}
              >
                Deshacer último
              </Boton>
              <Boton
                icono="poligono"
                tamano="sm"
                disabled={editor.cerrado || editor.vertices.length < 3}
                onClick={() => dispatch({ tipo: 'cerrar' })}
              >
                Cerrar polígono
              </Boton>
              <Boton icono="cancelar" tamano="sm" onClick={terminar}>
                Cancelar
              </Boton>
              <Boton icono="guardar" variante="primaria" tamano="sm" onClick={continuar}>
                {modo.tipo === 'nueva' ? 'Guardar geocerca' : 'Guardar cambios'}
              </Boton>
            </div>
          )}
          <div className="geo__lienzo">
            <GeocercasMapa
              geocercas={enMapa}
              seleccionadaId={seleccionadaId}
              editadaId={editada?.id ?? null}
              dibujando={dibujando}
              vertices={editor.vertices}
              cerrado={editor.cerrado}
              buscado={buscado}
              onSeleccionar={elegirEnMapa}
              onClicMapa={alAgregar}
              onMoverVertice={(indice, vertice) => dispatch({ tipo: 'mover', indice, vertice })}
              onEliminarVertice={(indice) => dispatch({ tipo: 'eliminar', indice })}
            />
          </div>
          <div className="geo__leyenda">
            <ul className="zona-leyenda" aria-label="Leyenda del mapa">
              {codigosDe('proposito').map((codigo) => (
                <li key={codigo}>
                  <MarcaDeZona proposito={codigo} />
                  {entradaDe('proposito', codigo).etiqueta}
                </li>
              ))}
              <li>
                <MarcaDeZona proposito="OTHER" inactiva />
                Inactiva (borde a trazos)
              </li>
            </ul>
          </div>
        </div>

        <div className="geo__lateral">
          {/* Sin datos por un fallo no se sabe si hay geocercas: basta el aviso de arriba. */}
          {!(geocercas.isError && !geocercas.data) && (
            <DataTable
              etiqueta="Geocercas"
              columnas={columnas}
              filas={filtradas.slice(pagina * tamano, (pagina + 1) * tamano)}
              clave={(g) => g.id}
              seleccionada={seleccionadaId}
              {...(!dibujando && { onSeleccionar: (g: Geocerca) => setSeleccionadaId(g.id) })}
              cargando={geocercas.isPending}
              vacio={
                vista.hayFiltros && lista.length > 0
                  ? 'Ninguna geocerca coincide con los filtros.'
                  : 'Aún no hay geocercas. Crea la primera con «Nueva geocerca».'
              }
            />
          )}
          <Paginador pagina={pagina} total={filtradas.length} onCambio={irA} />
          {seleccionada && !dibujando && (
            <section className="a-card geo__detalle" aria-label={`Detalle de ${seleccionada.name}`}>
              <h2 className="a-h2">{seleccionada.name}</h2>
              <dl className="geo__datos">
                <dt>Propósito</dt>
                <dd>
                  <EtiquetaDeEstado catalogo="proposito" codigo={seleccionada.purpose} conIcono />
                </dd>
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
                <dt>Vehículos dentro ahora</dt>
                <dd>{seleccionada.vehiclesInside ?? '—'}</dd>
                <dt>Vértices</dt>
                <dd>{seleccionada.polygon.length}</dd>
              </dl>
              <div className="geo__detalle-acciones">
                <Boton icono="editar" onClick={() => editarVertices(seleccionada)}>
                  Editar
                </Boton>
                {!seleccionada.active && (
                  <Boton
                    icono="reintentar"
                    disabled={reactivar.isPending}
                    onClick={() => reactivar.mutate(seleccionada.id)}
                  >
                    Reactivar
                  </Boton>
                )}
                {seleccionada.active && (
                  <Boton icono="darDeBaja" onClick={() => setADesactivar(seleccionada)}>
                    Desactivar
                  </Boton>
                )}
              </div>
              {puedeAsignar && seleccionada.active && !seleccionada.fleetWide && (
                <>
                  {seleccionada.purpose === 'RISK' && (
                    <p role="note" className="geo__aviso is-wa">
                      Cuidado: esta es una zona de riesgo. Si le asignas vehículos, la regla «Salida
                      de zona» la contará como zona permitida para ellos. Para avisar cuando entren
                      no hace falta asignarlos: usa una regla de «Entrada a una zona».
                    </p>
                  )}
                  <AsignarVehiculos key={seleccionada.id} geocerca={seleccionada} />
                </>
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
      <OfertaDeRegla geocerca={conOferta} onCerrar={() => setConOferta(null)} />
      <ConfirmDialog
        abierto={aDesactivar !== null}
        titulo="Desactivar geocerca"
        mensaje={`${aDesactivar?.name ?? ''} dejará de vigilar a los vehículos. Podrás reactivarla cuando quieras.`}
        textoConfirmar="Desactivar"
        iconoConfirmar="darDeBaja"
        peligro
        procesando={desactivar.isPending}
        onConfirmar={() => aDesactivar && desactivar.mutate(aDesactivar.id)}
        onCancelar={() => setADesactivar(null)}
      />
    </PaginaConfiguracion>
  )
}
