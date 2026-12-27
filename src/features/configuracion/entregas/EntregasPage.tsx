import { fechaHora } from '../../../shared/tiempo'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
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
import { etiquetaEstadoEntrega, etiquetaEstadoVehiculo } from '../../../shared/ui/etiquetas'
import { useToast } from '../../../shared/ui/useToast'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { CLAVE_CENTROS, listarCentros } from '../centros/centrosApi'
import { CLAVE_PLANTILLAS, listarPlantillas } from '../plantillas/plantillasApi'
import { CLAVE_PUNTOS, listarPuntos, type PuntoDeEntrega } from '../puntos-de-entrega/puntosApi'
import {
  CLAVE_ENTREGAS,
  CLAVE_VEHICULOS_ELEGIBLES,
  asignarVehiculo,
  crearEntrega,
  listarPendientes,
  listarPorEstado,
  listarVehiculosElegibles,
  type Entrega,
  type EstadoEntrega,
  type PaginaEntregas,
  type VehiculoElegible,
} from './entregasApi'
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

function textoVehiculo(v: VehiculoElegible): string {
  return `${v.plate ?? 'Vehículo sin placa'} · ${etiquetaEstadoVehiculo(v.status)}`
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
  const puntosConsulta = useQuery({
    queryKey: CLAVE_PUNTOS,
    queryFn: ({ signal }) => listarPuntos('true', { signal }),
  })
  const vehiculosConsulta = useQuery({
    queryKey: CLAVE_VEHICULOS_ELEGIBLES,
    queryFn: listarVehiculosElegibles,
  })
  const centrosConsulta = useQuery({ queryKey: CLAVE_CENTROS, queryFn: listarCentros })
  const plantillasConsulta = useQuery({ queryKey: CLAVE_PLANTILLAS, queryFn: listarPlantillas })
  const puntos: PuntoDeEntrega[] = puntosConsulta.data ?? []
  const centros = centrosConsulta.data ?? []
  const centrosActivos = centros.filter((c) => c.active)
  const plantillasActivas = (plantillasConsulta.data ?? []).filter((p) => p.active)
  const vehiculos = (vehiculosConsulta.data ?? []).filter((v) => v.status !== 'DECOMMISSIONED')

  const [nueva, setNueva] = useState(false)
  const [form, setForm] = useState<Formulario>(VACIO)
  const [errores, setErrores] = useState<Errores>(SIN_ERRORES)
  const [aAsignar, setAAsignar] = useState<Entrega | null>(null)
  const [vehiculoElegido, setVehiculoElegido] = useState('')
  const [erroresAsignar, setErroresAsignar] = useState<Errores>(SIN_ERRORES)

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
    id === null
      ? 'Sin asignar'
      : (vehiculosConsulta.data?.find((v) => v.vehicleId === id)?.plate ?? 'Vehículo asignado')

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
  const opcionesPunto = puntos.map((p) => (
    <option key={p.id} value={p.id}>
      {p.name}
    </option>
  ))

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
            <Select
              {...p}
              value={form.origen}
              onChange={(e) => cambiar('origen', e.target.value)}
              onBlur={() => val.tocar(claveOrigen)}
            >
              <option value="">
                {form.tipoOrigen === 'punto' ? 'Elige un punto' : 'Elige un centro'}
              </option>
              {form.tipoOrigen === 'punto'
                ? opcionesPunto
                : centrosActivos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
            </Select>
          )}
        </Field>
        <Field etiqueta="Destino" requerido error={val.error('destinationLocationId')}>
          {(p) => (
            <Select
              {...p}
              value={form.destino}
              onChange={(e) => cambiar('destino', e.target.value)}
              onBlur={() => val.tocar('destinationLocationId')}
            >
              <option value="">Elige un punto</option>
              {opcionesPunto}
            </Select>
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
                <Select
                  {...p}
                  value={form.plantilla}
                  onChange={(e) => cambiar('plantilla', e.target.value)}
                  onBlur={() => val.tocar('windowTemplateId')}
                >
                  <option value="">Elige una plantilla</option>
                  {plantillasActivas.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.startTime.slice(0, 5)} – {t.endTime.slice(0, 5)})
                    </option>
                  ))}
                </Select>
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
          ayuda="Se valida la disponibilidad y la capacidad de carga."
        >
          {(p) => (
            <Select
              {...p}
              value={vehiculoElegido}
              onChange={(e) => setVehiculoElegido(e.target.value)}
            >
              <option value="">Elige un vehículo</option>
              {vehiculos.map((v) => (
                <option key={v.vehicleId} value={v.vehicleId}>
                  {textoVehiculo(v)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </FormModal>
    </PaginaConfiguracion>
  )
}
