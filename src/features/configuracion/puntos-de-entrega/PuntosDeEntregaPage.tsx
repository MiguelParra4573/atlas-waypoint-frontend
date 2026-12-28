import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { esApiError } from '../../../shared/api/problem'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { Field, Input } from '../../../shared/ui/Field'
import { InputFiltrado } from '../../../shared/ui/InputFiltrado'
import { BarraFiltros } from '../../../shared/ui/BarraFiltros'
import { SinResultados } from '../../../shared/ui/SinResultados'
import type { Filtro } from '../../../shared/ui/filtros'
import { coincideTexto, filtroDeActivos, pasaActivo } from '../../../shared/ui/filtrosComunes'
import { useFiltros } from '../../../shared/ui/useFiltros'
import { useListaPaginada } from '../../../shared/ui/usePaginaDeFiltros'
import {
  filtrarMetros,
  LARGO_MAXIMO,
  useErroresEnLinea,
  validarLatitud,
  validarLongitud,
  validarNombre,
  validarRadio,
} from '../../../shared/validacion'
import { FormModal } from '../../../shared/ui/FormModal'
import { useToast } from '../../../shared/ui/useToast'
import { CamposCoordenadas } from '../CamposCoordenadas'
import { BuscadorDeLugares } from '../lugares/BuscadorDeLugares'
import { useLugarElegido } from '../lugares/useLugarElegido'
import { Paginador } from '../../../shared/ui/Paginador'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { MapaPuntos } from './MapaPuntos'
import {
  CLAVE_PUNTOS,
  borrarPunto,
  crearPunto,
  desactivarPunto,
  listarPuntos,
  type PuntoDeEntrega,
} from './puntosApi'
import { Boton } from '../../../shared/ui/Boton'

const RADIO_POR_DEFECTO = 100

const FILTROS: readonly Filtro<'q' | 'estado'>[] = [
  { tipo: 'busqueda', param: 'q', etiqueta: 'Buscar puntos' },
  filtroDeActivos('estado', { porDefecto: 'activos' }),
]

interface Formulario {
  name: string
  radiusM: string
  lat: string
  lon: string
}
const VACIO: Formulario = { name: '', radiusM: '', lat: '', lon: '' }

function numero(texto: string): number | undefined {
  const t = texto.trim().replace(',', '.')
  return t === '' || Number.isNaN(Number(t)) ? undefined : Number(t)
}

function columnasPuntos(
  desactivar: (p: PuntoDeEntrega) => void,
  borrar: (p: PuntoDeEntrega) => void,
): Columna<PuntoDeEntrega>[] {
  return [
    { id: 'nombre', encabezado: 'Nombre', celda: (p) => p.name },
    {
      id: 'coordenadas',
      encabezado: 'Coordenadas',
      celda: (p) => `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`,
    },
    {
      id: 'radio',
      encabezado: 'Radio (m)',
      alinear: 'derecha',
      celda: (p) => p.radiusM,
    },
    {
      id: 'estado',
      encabezado: 'Estado',
      celda: (p) => (
        <span className={`a-badge ${p.active ? 'is-ok' : 'is-ne'}`}>
          {p.active ? 'Activo' : 'Inactivo'}
        </span>
      ),
    },
    {
      id: 'acciones',
      encabezado: 'Acciones',
      celda: (p) => (
        <span className="cfgpag__acciones cfgacciones">
          {p.active && (
            <Boton
              icono="darDeBaja"
              tamano="sm"
              aria-label={`Desactivar ${p.name}`}
              onClick={() => desactivar(p)}
            >
              Desactivar
            </Boton>
          )}
          <Boton
            icono="eliminar"
            tamano="sm"
            aria-label={`Borrar ${p.name}`}
            onClick={() => borrar(p)}
          >
            Borrar
          </Boton>
        </span>
      ),
    },
  ]
}

export function PuntosDeEntregaPage() {
  const cliente = useQueryClient()
  const { avisar } = useToast()
  const vista = useFiltros(FILTROS)
  const { q, estado } = vista.valores
  // Todos, también los inactivos: se filtran aquí y el formulario enseña los activos en su mapa.
  const consulta = useQuery({
    queryKey: [...CLAVE_PUNTOS, 'all'],
    queryFn: ({ signal }) => listarPuntos('all', { signal }),
  })
  const puntos = consulta.data ?? []
  const filtrados = puntos.filter(
    (p) => pasaActivo(p.active, estado, 'activos') && coincideTexto(q, p.name),
  )
  const pag = useListaPaginada(vista, consulta.data && filtrados)

  const [seleccionadoId, setSeleccionadoId] = useState<string | null>(null)
  const [panel, setPanel] = useState(false)
  const [form, setForm] = useState<Formulario>(VACIO)
  const [buscado, setBuscado] = useLugarElegido()
  const [errores, setErrores] = useState<{
    campos: Record<string, string>
    general: string | null
  }>({ campos: {}, general: null })
  const [aDesactivar, setADesactivar] = useState<PuntoDeEntrega | null>(null)
  const [aBorrar, setABorrar] = useState<PuntoDeEntrega | null>(null)
  /** El borrado dio 409: el punto lo usan entregas y solo se puede desactivar. */
  const [enUso, setEnUso] = useState(false)

  const v = useErroresEnLinea(
    {
      name: validarNombre(form.name, 'El nombre'),
      radiusM: form.radiusM.trim() === '' ? null : validarRadio(form.radiusM),
      lat: validarLatitud(form.lat),
      lon: validarLongitud(form.lon),
    },
    errores.campos,
  )

  const refrescar = () => cliente.invalidateQueries({ queryKey: CLAVE_PUNTOS })

  const crear = useMutation({
    mutationFn: () =>
      crearPunto({
        name: form.name.trim(),
        lat: numero(form.lat),
        lon: numero(form.lon),
        radiusM: numero(form.radiusM),
      }),
    onSuccess: async (punto) => {
      await refrescar()
      cerrarPanel()
      avisar(`Punto "${punto.name}" creado`)
    },
    onError: (e) => setErrores(erroresDeFormulario(e)),
  })

  const desactivar = useMutation({
    mutationFn: (p: PuntoDeEntrega) => desactivarPunto(p.id),
    onSuccess: async (p) => {
      await refrescar()
      cerrarDialogos()
      avisar(`Punto "${p.name}" desactivado`)
    },
    onError: (e) => {
      cerrarDialogos()
      avisar(erroresDeFormulario(e).general ?? 'No se pudo desactivar', 'error')
    },
  })

  const borrar = useMutation({
    mutationFn: (p: PuntoDeEntrega) => borrarPunto(p.id),
    onSuccess: async () => {
      await refrescar()
      cerrarDialogos()
      avisar('Punto borrado')
    },
    onError: (e, p) => {
      if (esApiError(e) && e.status === 409) {
        if (p.active) return setEnUso(true)
        // Ya está inactivo: no queda nada que ofrecer.
        cerrarDialogos()
        avisar(`"${p.name}" no se puede borrar porque lo usan entregas. Ya está inactivo.`, 'error')
      } else {
        cerrarDialogos()
        avisar(erroresDeFormulario(e).general ?? 'No se pudo borrar', 'error')
      }
    },
  })

  /** Elegido en el mapa: se marca su fila y la tabla salta a su página. */
  function seleccionar(id: string) {
    setSeleccionadoId(id)
    pag.irAFila(filtrados.findIndex((p) => p.id === id))
  }
  function abrirPanel() {
    setForm(VACIO)
    setBuscado(null)
    setErrores({ campos: {}, general: null })
    setPanel(true)
  }
  function cerrarPanel() {
    setPanel(false)
  }
  function cerrarDialogos() {
    setADesactivar(null)
    setABorrar(null)
    setEnUso(false)
  }
  function cambiar(campo: keyof Formulario, valor: string) {
    setForm((f) => ({ ...f, [campo]: valor }))
  }
  function elegirEnMapa(lat: number, lon: number) {
    setForm((f) => ({ ...f, lat: lat.toFixed(6), lon: lon.toFixed(6) }))
  }

  const lat = numero(form.lat)
  const lon = numero(form.lon)
  const elegido =
    lat !== undefined && lon !== undefined
      ? { lat, lon, radiusM: numero(form.radiusM) ?? RADIO_POR_DEFECTO }
      : null

  const columnas = columnasPuntos(setADesactivar, setABorrar)

  return (
    <PaginaConfiguracion
      subtitulo="Sirven de origen y destino de las entregas."
      acciones={
        <Boton icono="crear" variante="primaria" onClick={abrirPanel}>
          Nuevo punto
        </Boton>
      }
    >
      <BarraFiltros
        filtrado={vista}
        etiqueta="Filtrar puntos de entrega"
        resultados={consulta.data ? filtrados.length : undefined}
        unidad={['punto', 'puntos']}
      />
      {consulta.isError && <p role="alert">No se pudieron cargar los puntos de entrega.</p>}
      {consulta.data && filtrados.length === 0 ? (
        <SinResultados
          filtrado={vista.hayFiltros}
          alLimpiar={vista.limpiar}
          sinCoincidencias="Ningún punto coincide con los filtros"
        >
          <p className="a-h2">No hay puntos de entrega activos</p>
        </SinResultados>
      ) : (
        <DataTable
          etiqueta="Puntos de entrega"
          columnas={columnas}
          filas={pag.visibles}
          clave={(p) => p.id}
          seleccionada={seleccionadoId}
          cargando={consulta.isPending}
        />
      )}
      <Paginador pagina={pag.pagina} total={pag.total} onCambio={pag.irA} />
      <div style={{ marginTop: 24 }}>
        <MapaPuntos
          puntos={filtrados.filter((p) => p.active)}
          seleccionadoId={seleccionadoId}
          onSeleccionar={seleccionar}
        />
      </div>

      <FormModal
        abierto={panel}
        seccion="Zonas · Puntos de entrega"
        titulo="Nuevo punto de entrega"
        textoGuardar="Crear punto"
        iconoGuardar="crear"
        guardando={crear.isPending}
        guardarDeshabilitado={v.invalido}
        error={errores.general}
        onCerrar={cerrarPanel}
        onGuardar={() => {
          setErrores({ campos: {}, general: null })
          crear.mutate()
        }}
      >
        <Field
          etiqueta="Nombre"
          requerido
          error={v.error('name')}
          contador={{ valor: form.name, maximo: LARGO_MAXIMO.nombre }}
        >
          {(p) => (
            <Input
              {...p}
              maxLength={LARGO_MAXIMO.nombre}
              value={form.name}
              onChange={(e) => cambiar('name', e.target.value)}
              onBlur={() => v.tocar('name')}
            />
          )}
        </Field>
        <Field
          etiqueta="Radio de llegada (m)"
          ancho="corto"
          error={v.error('radiusM')}
          ayuda="Vacío usa el radio por defecto del sistema."
        >
          {(p) => (
            <InputFiltrado
              {...p}
              inputMode="numeric"
              value={form.radiusM}
              filtrar={filtrarMetros}
              onValor={(valor) => cambiar('radiusM', valor)}
              placeholder="100"
              onBlur={() => v.tocar('radiusM')}
            />
          )}
        </Field>
        <p className="a-field__ayuda">Haz clic en el mapa para elegir la ubicación.</p>
        <BuscadorDeLugares elegido={buscado} alElegir={setBuscado} alUsarPunto={elegirEnMapa} />
        <MapaPuntos
          puntos={puntos.filter((p) => p.active)}
          elegido={elegido}
          onElegir={elegirEnMapa}
          buscado={buscado}
          alto={240}
        />
        <CamposCoordenadas
          lat={form.lat}
          lon={form.lon}
          onLat={(valor) => cambiar('lat', valor)}
          onLon={(valor) => cambiar('lon', valor)}
          errores={v}
        />
      </FormModal>

      <ConfirmDialog
        abierto={aDesactivar !== null}
        titulo="Desactivar punto"
        mensaje={`"${aDesactivar?.name ?? ''}" dejará de aparecer en el listado y no se podrá elegir en entregas nuevas. Las entregas que ya lo usan lo conservan.`}
        textoConfirmar="Desactivar"
        iconoConfirmar="darDeBaja"
        procesando={desactivar.isPending}
        onConfirmar={() => aDesactivar && desactivar.mutate(aDesactivar)}
        onCancelar={cerrarDialogos}
      />
      <ConfirmDialog
        abierto={aBorrar !== null}
        titulo={enUso ? 'El punto está en uso' : 'Borrar punto'}
        mensaje={
          enUso
            ? `"${aBorrar?.name ?? ''}" lo usan entregas y no se puede borrar. ¿Prefieres desactivarlo?`
            : `Se borrará "${aBorrar?.name ?? ''}". Esta acción no se puede deshacer.`
        }
        textoConfirmar={enUso ? 'Desactivar' : 'Borrar'}
        iconoConfirmar={enUso ? 'darDeBaja' : 'eliminar'}
        peligro={!enUso}
        procesando={borrar.isPending || desactivar.isPending}
        onConfirmar={() => {
          if (!aBorrar) return
          if (enUso) desactivar.mutate(aBorrar)
          else borrar.mutate(aBorrar)
        }}
        onCancelar={cerrarDialogos}
      />
    </PaginaConfiguracion>
  )
}
