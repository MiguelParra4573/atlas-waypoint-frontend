import { fechaHora } from '../../../shared/tiempo'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { erroresDeFormulario } from '../../../shared/api/erroresDeFormulario'
import { DataTable, type Columna } from '../../../shared/ui/DataTable'
import { Field, Input, Select } from '../../../shared/ui/Field'
import { useErroresEnLinea, validarCarga, validarVentana } from '../../../shared/validacion'
import { SidePanel } from '../../../shared/ui/SidePanel'
import { etiquetaEstadoEntrega, etiquetaEstadoVehiculo } from '../../../shared/ui/etiquetas'
import { useToast } from '../../../shared/ui/useToast'
import { PaginaConfiguracion } from '../PaginaConfiguracion'
import { CLAVE_PUNTOS, listarPuntos, type PuntoDeEntrega } from '../puntos-de-entrega/puntosApi'
import {
  CLAVE_ENTREGAS,
  CLAVE_VEHICULOS_ELEGIBLES,
  asignarVehiculo,
  crearEntrega,
  listarPendientes,
  listarVehiculosElegibles,
  type Entrega,
  type VehiculoElegible,
} from './entregasApi'

interface Formulario {
  origen: string
  destino: string
  inicio: string
  fin: string
  cargaKg: string
}
const VACIO: Formulario = { origen: '', destino: '', inicio: '', fin: '', cargaKg: '' }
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
  placa: (id: string | null) => string,
  asignar: (e: Entrega) => void,
): Columna<Entrega>[] {
  return [
    { id: 'origen', encabezado: 'Origen', celda: (e) => nombrePunto(e.originLocationId) },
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
      celda: (e) => (
        <button
          type="button"
          className="a-btn a-btn--secondary a-btn--sm"
          aria-label={`${e.vehicleId ? 'Cambiar' : 'Asignar'} vehículo de la entrega a ${nombrePunto(e.destinationLocationId)}`}
          onClick={() => asignar(e)}
        >
          {e.vehicleId ? 'Cambiar vehículo' : 'Asignar vehículo'}
        </button>
      ),
    },
  ]
}

function textoVehiculo(v: VehiculoElegible): string {
  return `${v.plate ?? v.vehicleId.slice(0, 8)} · ${etiquetaEstadoVehiculo(v.status)}`
}

export function EntregasPage() {
  const cliente = useQueryClient()
  const { avisar } = useToast()
  const pendientes = useQuery({ queryKey: CLAVE_ENTREGAS, queryFn: listarPendientes })
  const puntosConsulta = useQuery({ queryKey: CLAVE_PUNTOS, queryFn: () => listarPuntos() })
  const vehiculosConsulta = useQuery({
    queryKey: CLAVE_VEHICULOS_ELEGIBLES,
    queryFn: listarVehiculosElegibles,
  })
  const puntos: PuntoDeEntrega[] = puntosConsulta.data ?? []
  const vehiculos = (vehiculosConsulta.data ?? []).filter((v) => v.status !== 'DECOMMISSIONED')

  const [nueva, setNueva] = useState(false)
  const [form, setForm] = useState<Formulario>(VACIO)
  const [errores, setErrores] = useState<Errores>(SIN_ERRORES)
  const [aAsignar, setAAsignar] = useState<Entrega | null>(null)
  const [vehiculoElegido, setVehiculoElegido] = useState('')
  const [erroresAsignar, setErroresAsignar] = useState<Errores>(SIN_ERRORES)

  const val = useErroresEnLinea(
    {
      originLocationId: form.origen === '' ? 'Elige el origen' : null,
      destinationLocationId:
        form.destino === ''
          ? 'Elige el destino'
          : form.destino === form.origen
            ? 'El destino debe ser distinto del origen'
            : null,
      plannedStart: form.inicio === '' ? 'El inicio es obligatorio' : null,
      plannedEnd: form.fin === '' ? 'El fin es obligatorio' : validarVentana(form.inicio, form.fin),
      cargoKg: validarCarga(form.cargaKg),
    },
    errores.campos,
  )

  const refrescar = () => cliente.invalidateQueries({ queryKey: CLAVE_ENTREGAS })

  const crear = useMutation({
    mutationFn: () =>
      crearEntrega({
        originLocationId: form.origen || undefined,
        destinationLocationId: form.destino || undefined,
        plannedStart: aInstante(form.inicio),
        plannedEnd: aInstante(form.fin),
        cargoKg: form.cargaKg.trim() === '' ? undefined : Number(form.cargaKg),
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

  const nombrePunto = (id: string) => puntos.find((p) => p.id === id)?.name ?? id.slice(0, 8)
  const placa = (id: string | null) =>
    id === null
      ? 'Sin asignar'
      : (vehiculosConsulta.data?.find((v) => v.vehicleId === id)?.plate ?? id.slice(0, 8))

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

  const filas = pendientes.data ?? []
  const opcionesPunto = puntos.map((p) => (
    <option key={p.id} value={p.id}>
      {p.name}
    </option>
  ))

  return (
    <PaginaConfiguracion
      subtitulo={`${filas.length} entregas pendientes de vehículo.`}
      acciones={
        <button type="button" className="a-btn a-btn--primary" onClick={abrirNueva}>
          Nueva entrega
        </button>
      }
    >
      {pendientes.isError && <p role="alert">No se pudieron cargar las entregas.</p>}
      <DataTable
        etiqueta="Entregas pendientes"
        columnas={columnasEntregas(nombrePunto, placa, abrirAsignar)}
        filas={filas}
        clave={(e) => e.id}
        cargando={pendientes.isPending}
        vacio="No hay entregas pendientes."
      />

      <SidePanel
        abierto={nueva}
        seccion="Operación · Entregas"
        titulo="Nueva entrega"
        textoGuardar="Crear entrega"
        guardando={crear.isPending}
        guardarDeshabilitado={val.invalido}
        error={errores.general}
        onCerrar={() => setNueva(false)}
        onGuardar={() => {
          setErrores(SIN_ERRORES)
          crear.mutate()
        }}
      >
        <Field etiqueta="Origen" requerido error={val.error('originLocationId')}>
          {(p) => (
            <Select
              {...p}
              value={form.origen}
              onChange={(e) => cambiar('origen', e.target.value)}
              onBlur={() => val.tocar('originLocationId')}
            >
              <option value="">Elige un punto</option>
              {opcionesPunto}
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
        <Field etiqueta="Inicio planificado" requerido error={val.error('plannedStart')}>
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
        <Field etiqueta="Fin planificado" requerido error={val.error('plannedEnd')}>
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
        <Field etiqueta="Carga (kg)" requerido error={val.error('cargoKg')}>
          {(p) => (
            <Input
              {...p}
              inputMode="numeric"
              value={form.cargaKg}
              onChange={(e) => cambiar('cargaKg', e.target.value)}
              onBlur={() => val.tocar('cargoKg')}
            />
          )}
        </Field>
      </SidePanel>

      <SidePanel
        abierto={aAsignar !== null}
        seccion="Operación · Entregas"
        titulo="Asignar vehículo"
        textoGuardar="Asignar"
        guardando={asignar.isPending}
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
          error={erroresAsignar.campos.vehicleId}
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
      </SidePanel>
    </PaginaConfiguracion>
  )
}
