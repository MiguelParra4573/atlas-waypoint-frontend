import { fechaHora } from '../../../shared/tiempo'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { Combobox, type Opcion } from '../../../shared/ui/Combobox'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { Field, Input, Select } from '../../../shared/ui/Field'
import { InputFiltrado } from '../../../shared/ui/InputFiltrado'
import { FilterChips } from '../../../shared/ui/FilterChips'
import { Paginador } from '../../../shared/ui/Paginador'
import { usePaginacion } from '../../../shared/ui/usePaginacion'
import {
  filtrarKilos,
  leerNumero,
  useErroresEnLinea,
  validarCarga,
  validarFechaIso,
  validarVentana,
} from '../../../shared/validacion'
import { FormModal } from '../../../shared/ui/FormModal'
import { etiquetaEstadoEntrega } from '../../../shared/ui/etiquetas'
import { useToast } from '../../../shared/ui/useToast'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { CLAVE_CENTROS, listarCentros } from '../centros/centrosApi'
import { CLAVE_PLANTILLAS, listarPlantillas } from '../plantillas/plantillasApi'
import { CLAVE_PUNTOS, listarPuntos, type PuntoDeEntrega } from '../puntos-de-entrega/puntosApi'
import {
  CLAVE_ENTREGAS,
  asignarVehiculo,
  crearEntrega,
  listarPendientes,
  listarPorEstado,
  type Entrega,
  type EstadoEntrega,
  type PaginaEntregas,
} from './entregasApi'
import { useVehiculosParaEntrega } from './useVehiculosParaEntrega'
import { Boton } from '../../../shared/ui/Boton'

type TipoOrigen = 'punto' | 'centro'
type TipoVentana = 'fechas' | 'plantilla'

/** `SIN_VEHICULO`: pendientes todavía sin vehículo (`/deliveries/pending`); el resto filtra por estado. */
type Filtro = 'SIN_VEHICULO' | EstadoEntrega
const FILTROS: { valor: Filtro; etiqueta: string }[] = [
  { valor: 'SIN_VEHICULO', etiqueta: 'Sin vehículo' },
  { valor: 'PENDING', etiqueta: etiquetaEstadoEntrega('PENDING') },
  { valor: 'IN_TRANSIT', etiqueta: etiquetaEstadoEntrega('IN_TRANSIT') },
  { valor: 'DELAYED', etiqueta: etiquetaEstadoEntrega('DELAYED') },
  { valor: 'DELIVERED', etiqueta: etiquetaEstadoEntrega('DELIVERED') },
]

interface Formulario {
  tipoOrigen: TipoOrigen
  origen: string
  destino: string
  tipoVentana: TipoVentana
  inicio: string
  fin: string
  plantilla: string
  fecha: string
  cargaKg: string
}
const VACIO: Formulario = {
  tipoOrigen: 'punto',
  origen: '',
  destino: '',
  tipoVentana: 'fechas',
  inicio: '',
  fin: '',
  plantilla: '',
  fecha: '',
  cargaKg: '',
}
type Errores = { campos: Record<string, string>; general: string | null }
const SIN_ERRORES: Errores = { campos: {}, general: null }

/** `datetime-local` entrega hora local sin zona; el backend pide un instante con zona. */
function aInstante(local: string): string | undefined {
  if (!local) return undefined
  const fecha = new Date(local)
  return Number.isNaN(fecha.getTime()) ? undefined : fecha.toISOString()
}

function formatoVentana(entrega: Entrega): string {
  return `${fechaHora(entrega.plannedStart)} – ${fechaHora(entrega.plannedEnd)}`
}

function columnasEntregas(
  nombrePunto: (id: string) => string,
  nombreOrigen: (e: Entrega) => string,
  placa: (id: string | null) => string,
  asignar: (e: Entrega) => void,
): Columna<Entrega>[] {
  return [
    {
      id: 'origen',
      encabezado: 'Origen',
      celda: (e) => nombreOrigen(e),
    },
    { id: 'destino', encabezado: 'Destino', celda: (e) => nombrePunto(e.destinationLocationId) },
    { id: 'ventana', encabezado: 'Ventana planificada', celda: formatoVentana },
    {
      id: 'carga',
      encabezado: 'Carga (kg)',
      alinear: 'derecha',
      celda: (e) => e.cargoKg ?? '—',
    },
    { id: 'vehiculo', encabezado: 'Vehículo', celda: (e) => placa(e.vehicleId) },
    {
      id: 'estado',
      encabezado: 'Estado',
      celda: (e) => <span className="a-badge is-wa">{etiquetaEstadoEntrega(e.status)}</span>,
    },
    {
      id: 'acciones',
      encabezado: 'Acciones',
      celda: (e) =>
        e.status === 'PENDING' && (
          <span className="cfgacciones">
            <Boton
              icono="asignar"
              tamano="sm"
              aria-label={`${e.vehicleId ? 'Cambiar' : 'Asignar'} vehículo de la entrega a ${nombrePunto(e.destinationLocationId)}`}
              onClick={() => asignar(e)}
            >
              {e.vehicleId ? 'Cambiar vehículo' : 'Asignar vehículo'}
            </Boton>
          </span>
        ),
    },
  ]
}

export function EntregasPage() {
  const cliente = useQueryClient()
  const { avisar } = useToast()
  const [filtro, setFiltro] = useState<Filtro>('SIN_VEHICULO')
  const paginacion = usePaginacion(filtro)
  // Los pendientes llegan todos y se paginan en pantalla; el resto, página a página del servidor.
  const enPantalla = filtro === 'SIN_VEHICULO'
  const delServidor = enPantalla ? null : [paginacion.pagina, paginacion.tamano]
  const entregas = useQuery({
    queryKey: [...CLAVE_ENTREGAS, filtro, delServidor],
    queryFn: async (): Promise<PaginaEntregas> => {
      if (filtro !== 'SIN_VEHICULO') {
        return listarPorEstado(filtro, paginacion.pagina, paginacion.tamano)
      }
      const items = await listarPendientes()
      return { items, page: 0, size: items.length, total: items.length }
    },
    placeholderData: keepPreviousData,
  })
  const total = entregas.data?.total ?? 0
  const pagina = paginacion.limitar(entregas.isFetching ? undefined : entregas.data?.total)
  // También los inactivos: las entregas antiguas los siguen nombrando.
  const puntosConsulta = useQuery({
    queryKey: [...CLAVE_PUNTOS, 'all'],
    queryFn: ({ signal }) => listarPuntos('all', { signal }),
  })
  const centrosConsulta = useQuery({ queryKey: CLAVE_CENTROS, queryFn: listarCentros })
  const plantillasConsulta = useQuery({ queryKey: CLAVE_PLANTILLAS, queryFn: listarPlantillas })
  const puntos: PuntoDeEntrega[] = puntosConsulta.data ?? []
  const centros = centrosConsulta.data ?? []
  const opcionesPunto: Opcion[] = puntos
    .filter((p) => p.active)
    .map((p) => ({
      valor: p.id,
      etiqueta: p.name,
      detalle: `Radio ${p.radiusM} m · ${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`,
    }))
  const opcionesCentro: Opcion[] = centros
    .filter((c) => c.active)
    .map((c) => ({ valor: c.id, etiqueta: c.name, detalle: c.address ?? undefined }))
  const opcionesPlantilla: Opcion[] = (plantillasConsulta.data ?? [])
    .filter((p) => p.active)
    .map((p) => ({
      valor: p.id,
      etiqueta: p.name,
      detalle: `${p.startTime.slice(0, 5)} – ${p.endTime.slice(0, 5)}`,
    }))

  const [nueva, setNueva] = useState(false)
  const [form, setForm] = useState<Formulario>(VACIO)
  const [errores, setErrores] = useState<Errores>(SIN_ERRORES)
  const [aAsignar, setAAsignar] = useState<Entrega | null>(null)
  const [vehiculoElegido, setVehiculoElegido] = useState('')
  const [erroresAsignar, setErroresAsignar] = useState<Errores>(SIN_ERRORES)

  const vehiculos = useVehiculosParaEntrega(aAsignar)
  const consultaOrigen = form.tipoOrigen === 'punto' ? puntosConsulta : centrosConsulta

  const claveOrigen = form.tipoOrigen === 'punto' ? 'originLocationId' : 'originCenterId'
  const val = useErroresEnLinea(
    {
      [claveOrigen]: form.origen === '' ? 'Elige el origen' : null,
      destinationLocationId:
        form.destino === ''
          ? 'Elige el destino'
          : form.tipoOrigen === 'punto' && form.destino === form.origen
            ? 'El destino debe ser distinto del origen'
            : null,
      ...(form.tipoVentana === 'fechas'
        ? {
            plannedStart: form.inicio === '' ? 'El inicio es obligatorio' : null,
            plannedEnd:
              form.fin === '' ? 'El fin es obligatorio' : validarVentana(form.inicio, form.fin),
          }
        : {
            windowTemplateId: form.plantilla === '' ? 'Elige la plantilla' : null,
            date: validarFechaIso(form.fecha, 'La fecha'),
          }),
      cargoKg: validarCarga(form.cargaKg),
    },
    errores.campos,
  )

  const refrescar = () => cliente.invalidateQueries({ queryKey: CLAVE_ENTREGAS })

  const crear = useMutation({
    mutationFn: () =>
      crearEntrega({
        ...(form.tipoOrigen === 'punto'
          ? { originLocationId: form.origen || undefined }
          : { originCenterId: form.origen || undefined }),
        destinationLocationId: form.destino || undefined,
        ...(form.tipoVentana === 'fechas'
          ? { plannedStart: aInstante(form.inicio), plannedEnd: aInstante(form.fin) }
          : { windowTemplateId: form.plantilla || undefined, date: form.fecha || undefined }),
        cargoKg: leerNumero(form.cargaKg) ?? undefined,
      }),
    onSuccess: async () => {
      await refrescar()
      setNueva(false)
      avisar('Entrega creada')
    },
    onError: (e) => setErrores(erroresDeFormulario(e)),
  })

  const asignar = useMutation({
    mutationFn: (entrega: Entrega) => asignarVehiculo(entrega.id, vehiculoElegido),
    onSuccess: async () => {
      await refrescar()
      setAAsignar(null)
      avisar('Vehículo asignado')
    },
    onError: (e) => setErroresAsignar(erroresDeFormulario(e)),
  })

  const nombrePunto = (id: string) => puntos.find((p) => p.id === id)?.name ?? 'Punto no disponible'
  const nombreOrigen = (e: Entrega) =>
    e.originCenterId
      ? (centros.find((c) => c.id === e.originCenterId)?.name ?? 'Centro no disponible')
      : e.originLocationId
        ? nombrePunto(e.originLocationId)
        : '—'
  const placa = (id: string | null) =>
    id === null ? 'Sin asignar' : (vehiculos.placa(id) ?? 'Vehículo asignado')

  function abrirNueva() {
    setForm(VACIO)
    setErrores(SIN_ERRORES)
    setNueva(true)
  }
  function abrirAsignar(entrega: Entrega) {
    setVehiculoElegido(entrega.vehicleId ?? '')
    setErroresAsignar(SIN_ERRORES)
    setAAsignar(entrega)
  }
  function cambiar(campo: keyof Formulario, valor: string) {
    setForm((f) => ({ ...f, [campo]: valor }))
  }

  const desde = enPantalla ? pagina * paginacion.tamano : 0
  const filas = (entregas.data?.items ?? []).slice(desde, desde + paginacion.tamano)

  return (
    <PaginaConfiguracion
      subtitulo={`${total} entregas.`}
      acciones={
        <Boton icono="crear" variante="primaria" onClick={abrirNueva}>
          Nueva entrega
        </Boton>
      }
    >
      <div className="cfgbarra">
        <FilterChips<Filtro>
          etiqueta="Filtrar por estado"
          valor={filtro}
          onCambio={setFiltro}
          opciones={FILTROS}
        />
      </div>
      {entregas.isError && <p role="alert">No se pudieron cargar las entregas.</p>}
      <DataTable
        etiqueta="Entregas"
        columnas={columnasEntregas(nombrePunto, nombreOrigen, placa, abrirAsignar)}
        filas={filas}
        clave={(e) => e.id}
        cargando={entregas.isPending}
        vacio="No hay entregas en este estado."
      />
      <Paginador pagina={pagina} total={total} onCambio={paginacion.irA} />

      <FormModal
        abierto={nueva}
        seccion="Operación · Entregas"
        titulo="Nueva entrega"
        textoGuardar="Crear entrega"
        iconoGuardar="crear"
        guardando={crear.isPending}
        guardarDeshabilitado={val.invalido}
        error={errores.general}
        onCerrar={() => setNueva(false)}
        onGuardar={() => {
          setErrores(SIN_ERRORES)
          crear.mutate()
        }}
      >
        <Field etiqueta="Tipo de origen" ancho="medio">
          {(p) => (
            <Select
              {...p}
              value={form.tipoOrigen}
              onChange={(e) =>
                setForm((f) => ({ ...f, tipoOrigen: e.target.value as TipoOrigen, origen: '' }))
              }
            >
              <option value="punto">Punto de entrega</option>
              <option value="centro">Centro de distribución</option>
            </Select>
          )}
        </Field>
        <Field etiqueta="Origen" requerido error={val.error(claveOrigen)}>
          {(p) => (
            <Combobox
              {...p}
              requerido
              opciones={form.tipoOrigen === 'punto' ? opcionesPunto : opcionesCentro}
              valor={form.origen || null}
              alCambiar={(o) => cambiar('origen', o?.valor ?? '')}
              onBlur={() => val.tocar(claveOrigen)}
              placeholder={form.tipoOrigen === 'punto' ? 'Elige un punto' : 'Elige un centro'}
              cargando={consultaOrigen.isPending}
              error={consultaOrigen.isError ? 'No se pudo cargar la lista de orígenes.' : null}
              alReintentar={() => void consultaOrigen.refetch()}
            />
          )}
        </Field>
        <Field etiqueta="Destino" requerido error={val.error('destinationLocationId')}>
          {(p) => (
            <Combobox
              {...p}
              requerido
              opciones={opcionesPunto}
              valor={form.destino || null}
              alCambiar={(o) => cambiar('destino', o?.valor ?? '')}
              onBlur={() => val.tocar('destinationLocationId')}
              placeholder="Elige un punto"
              cargando={puntosConsulta.isPending}
              error={puntosConsulta.isError ? 'No se pudieron cargar los puntos.' : null}
              alReintentar={() => void puntosConsulta.refetch()}
            />
          )}
        </Field>
        <Field etiqueta="Ventana" ancho="medio">
          {(p) => (
            <Select
              {...p}
              value={form.tipoVentana}
              onChange={(e) => cambiar('tipoVentana', e.target.value)}
            >
              <option value="fechas">Fechas explícitas</option>
              <option value="plantilla">Plantilla y fecha</option>
            </Select>
          )}
        </Field>
        {form.tipoVentana === 'fechas' ? (
          <div className="a-fila">
            <Field
              etiqueta="Inicio planificado"
              requerido
              ancho="medio"
              error={val.error('plannedStart')}
            >
              {(p) => (
                <Input
                  {...p}
                  type="datetime-local"
                  value={form.inicio}
                  onChange={(e) => cambiar('inicio', e.target.value)}
                  onBlur={() => val.tocar('plannedStart')}
                />
              )}
            </Field>
            <Field
              etiqueta="Fin planificado"
              requerido
              ancho="medio"
              error={val.error('plannedEnd')}
            >
              {(p) => (
                <Input
                  {...p}
                  type="datetime-local"
                  value={form.fin}
                  onChange={(e) => cambiar('fin', e.target.value)}
                  onBlur={() => val.tocar('plannedEnd')}
                />
              )}
            </Field>
          </div>
        ) : (
          <>
            <Field
              etiqueta="Plantilla"
              requerido
              ancho="medio"
              error={val.error('windowTemplateId')}
            >
              {(p) => (
                <Combobox
                  {...p}
                  requerido
                  opciones={opcionesPlantilla}
                  valor={form.plantilla || null}
                  alCambiar={(o) => cambiar('plantilla', o?.valor ?? '')}
                  onBlur={() => val.tocar('windowTemplateId')}
                  placeholder="Elige una plantilla"
                  cargando={plantillasConsulta.isPending}
                  error={
                    plantillasConsulta.isError ? 'No se pudieron cargar las plantillas.' : null
                  }
                  alReintentar={() => void plantillasConsulta.refetch()}
                />
              )}
            </Field>
            <Field etiqueta="Fecha" requerido ancho="medio" error={val.error('date')}>
              {(p) => (
                <Input
                  {...p}
                  type="date"
                  value={form.fecha}
                  onChange={(e) => cambiar('fecha', e.target.value)}
                  onBlur={() => val.tocar('date')}
                />
              )}
            </Field>
          </>
        )}
        <Field etiqueta="Carga (kg)" requerido ancho="corto" error={val.error('cargoKg')}>
          {(p) => (
            <InputFiltrado
              {...p}
              inputMode="numeric"
              value={form.cargaKg}
              filtrar={filtrarKilos}
              onValor={(valor) => cambiar('cargaKg', valor)}
              placeholder="300"
              onBlur={() => val.tocar('cargoKg')}
            />
          )}
        </Field>
      </FormModal>

      <FormModal
        abierto={aAsignar !== null}
        seccion="Operación · Entregas"
        titulo="Asignar vehículo"
        textoGuardar="Asignar"
        iconoGuardar="asignar"
        guardando={asignar.isPending}
        guardarDeshabilitado={vehiculoElegido === ''}
        error={erroresAsignar.general}
        onCerrar={() => setAAsignar(null)}
        onGuardar={() => {
          setErroresAsignar(SIN_ERRORES)
          if (aAsignar) asignar.mutate(aAsignar)
        }}
      >
        <Field
          etiqueta="Vehículo"
          requerido
          error={erroresAsignar.campos.vehicleId ?? erroresAsignar.campos.cargoKg}
          ayuda={
            vehiculos.conListado
              ? 'Se valida la disponibilidad y la capacidad de carga.'
              : 'Solo aparecen los vehículos que ya han reportado su posición. Se valida la disponibilidad y la capacidad de carga.'
          }
        >
          {(p) => (
            <Combobox
              {...p}
              requerido
              opciones={vehiculos.opciones}
              valor={vehiculoElegido || null}
              alCambiar={(o) => setVehiculoElegido(o?.valor ?? '')}
              placeholder="Elige un vehículo"
              textoVacio="Ningún vehículo coincide"
              cargando={vehiculos.cargando}
              error={vehiculos.error}
              alReintentar={vehiculos.reintentar}
            />
          )}
        </Field>
      </FormModal>
    </PaginaConfiguracion>
  )
}
