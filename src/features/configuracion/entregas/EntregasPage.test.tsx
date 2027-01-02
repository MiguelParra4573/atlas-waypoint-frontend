import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { ToastProvider } from '../../../shared/ui/Toast'
import { SeccionContext } from '../seccionActual'
import { EntregasPage } from './EntregasPage'

const PUNTOS = [
  { id: 'p1', name: 'Bodega Norte', lat: -0.1, lon: -78.48, radiusM: 150, active: true },
  { id: 'p2', name: 'Cliente Sur', lat: -0.28, lon: -78.54, radiusM: 80, active: true },
]
const ENTREGA = {
  id: 'e1',
  vehicleId: null,
  originLocationId: 'p1',
  destinationLocationId: 'p2',
  plannedStart: '2026-12-22T14:00:00Z',
  plannedEnd: '2026-12-22T16:00:00Z',
  cargoKg: 300,
  status: 'PENDING',
  actualArrivalAt: null,
}
const asignable = (id: string, plate: string) => ({
  id,
  plate,
  type: 'CAMION',
  typeName: 'Camión',
  status: 'IDLE',
  capacityKg: null,
  acceptsDeliveries: true,
})
const VEHICULOS = [asignable('v1', 'PBA-1234')]

const CENTROS = [
  { id: 'c1', name: 'CD Norte', lat: -0.1, lon: -78.4, address: null, active: true },
  { id: 'c2', name: 'CD Viejo', lat: -0.2, lon: -78.5, address: null, active: false },
]
const PLANTILLAS = [
  { id: 't1', name: 'Mañana', startTime: '08:00', endTime: '12:00', active: true },
  { id: 't2', name: 'Vieja', startTime: '01:00', endTime: '02:00', active: false },
]

const pagina = (items: unknown[]) =>
  respuestaJson({ items, page: 0, size: 200, total: items.length })
const llamadas = (metodo: string) =>
  fetchMock.mock.calls.filter(([, init]) => (init?.method ?? 'GET') === metodo)

function servidor(extra: (url: string, metodo: string) => Response | undefined) {
  fetchMock.mockImplementation((url, init) => {
    const u = String(url)
    const respuesta = extra(u, init?.method ?? 'GET')
    if (respuesta) return Promise.resolve(respuesta)
    if (u.includes('/deliveries/assignable-vehicles')) {
      return Promise.resolve(respuestaJson(VEHICULOS))
    }
    if (u.includes('/deliveries?')) return Promise.resolve(pagina([ENTREGA]))
    if (u.includes('/distribution-centers')) return Promise.resolve(pagina(CENTROS))
    if (u.includes('/delivery-window-templates')) return Promise.resolve(pagina(PLANTILLAS))
    if (u.includes('/locations')) return Promise.resolve(pagina(PUNTOS))
    return Promise.resolve(respuestaJson({}, 404))
  })
}

const campo = (nombre: RegExp) => screen.getByRole('combobox', { name: nombre })
/** Abre la lista de un campo y elige la opción cuyo nombre empieza así. */
async function elegir(nombre: RegExp, opcion: RegExp) {
  fireEvent.click(campo(nombre))
  fireEvent.click(await screen.findByRole('option', { name: opcion }))
}
/** Abre la lista de vehículos y espera a que esté el primero. */
async function abrirVehiculos() {
  fireEvent.click(await screen.findByRole('button', { name: /Asignar vehículo/ }))
  fireEvent.click(campo(/^Vehículo/))
  return screen.findByRole('option', { name: /^PBA-1234/ })
}

const vehiculo = (id: string, plate: string, status: string, capacityKg: number) => ({
  id,
  plate,
  type: 'CAMION',
  typeName: 'Camión',
  status,
  capacityKg,
  acceptsDeliveries: status === 'IDLE' || status === 'ACTIVE',
})

function pantalla() {
  render(
    <MemoryRouter>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ToastProvider>
          <SeccionContext
            value={{ etiqueta: 'Entregas', grupo: 'Operación', permiso: 'GESTIONAR_ENTREGAS' }}
          >
            <EntregasPage />
          </SeccionContext>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('EntregasPage', () => {
  beforeEach(() => vi.stubGlobal('fetch', fetchMock))
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('lista las pendientes con nombres de puntos y estado en español', async () => {
    servidor(() => undefined)
    pantalla()

    const fila = within(await screen.findByRole('row', { name: /Bodega Norte/ }))
    expect(fila.getByText('Cliente Sur')).toBeInTheDocument()
    expect(fila.getByText('300')).toBeInTheDocument()
    expect(fila.getByText('Sin asignar')).toBeInTheDocument()
    expect(fila.getByText('Pendiente')).toBeInTheDocument()
  })

  it('muestra el 422 de la creación en el campo correspondiente', async () => {
    servidor((_u, metodo) =>
      metodo === 'POST'
        ? respuestaJson(
            { status: 422, detail: 'Ventana de entrega inválida', field: 'plannedEnd' },
            422,
          )
        : undefined,
    )
    pantalla()
    await screen.findByText('Bodega Norte')

    fireEvent.click(screen.getByRole('button', { name: 'Nueva entrega' }))
    await elegir(/^Origen/, /^Bodega Norte/)
    await elegir(/^Destino/, /^Cliente Sur/)
    fireEvent.change(screen.getByLabelText(/Inicio/), { target: { value: '2026-12-22T14:00' } })
    fireEvent.change(screen.getByLabelText(/Fin/), { target: { value: '2026-12-22T16:00' } })
    fireEvent.change(screen.getByLabelText(/Carga/), { target: { value: '300' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear entrega' }))

    expect(await screen.findByText('Ventana de entrega inválida')).toBeInTheDocument()
    const cuerpo = JSON.parse(String(llamadas('POST')[0]![1]!.body))
    expect(cuerpo).toMatchObject({
      originLocationId: 'p1',
      destinationLocationId: 'p2',
      cargoKg: 300,
    })
    expect(cuerpo.plannedStart).toMatch(/Z$/)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('ventana invertida y carga cero: errores en línea y Crear deshabilitado', async () => {
    servidor(() => undefined)
    pantalla()
    await screen.findByText('Bodega Norte')
    fireEvent.click(screen.getByRole('button', { name: 'Nueva entrega' }))
    await elegir(/^Origen/, /^Bodega Norte/)
    await elegir(/^Destino/, /^Bodega Norte/)
    fireEvent.change(screen.getByLabelText(/Inicio/), { target: { value: '2026-12-22T16:00' } })
    const fin = screen.getByLabelText(/Fin/)
    fireEvent.change(fin, { target: { value: '2026-12-22T14:00' } })
    fireEvent.blur(fin)
    const carga = screen.getByLabelText(/Carga/)
    fireEvent.change(carga, { target: { value: '0' } })
    fireEvent.blur(carga)
    fireEvent.blur(screen.getByLabelText(/Destino/))
    expect(screen.getByText('El fin debe ser posterior al inicio')).toBeInTheDocument()
    expect(screen.getByText('La carga debe ser un entero entre 1 y 100000')).toBeInTheDocument()
    expect(screen.getByText('El destino debe ser distinto del origen')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Crear entrega' })).toBeDisabled()
  })

  it('crea con un centro de distribución como origen y una plantilla con fecha', async () => {
    servidor((_u, metodo) => (metodo === 'POST' ? respuestaJson(ENTREGA, 201) : undefined))
    pantalla()
    await screen.findByText('Bodega Norte')
    fireEvent.click(screen.getByRole('button', { name: 'Nueva entrega' }))
    fireEvent.change(screen.getByLabelText('Tipo de origen'), { target: { value: 'centro' } })
    fireEvent.click(campo(/^Origen/))
    await screen.findByRole('option', { name: /^CD Norte/ })
    expect(screen.queryByRole('option', { name: /CD Viejo/ })).not.toBeInTheDocument()
    await elegir(/^Origen/, /^CD Norte/)
    await elegir(/^Destino/, /^Cliente Sur/)
    fireEvent.change(screen.getByLabelText('Ventana'), { target: { value: 'plantilla' } })
    expect(screen.queryByLabelText(/Inicio/)).not.toBeInTheDocument()
    fireEvent.click(campo(/^Plantilla/))
    await screen.findByRole('option', { name: /^Mañana/ })
    expect(screen.queryByRole('option', { name: /Vieja/ })).not.toBeInTheDocument()
    await elegir(/^Plantilla/, /^Mañana/)
    fireEvent.change(screen.getByLabelText(/Fecha/), { target: { value: '2026-12-30' } })
    fireEvent.change(screen.getByLabelText(/Carga/), { target: { value: '300' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear entrega' }))

    await waitFor(() => expect(llamadas('POST')).toHaveLength(1))
    expect(JSON.parse(String(llamadas('POST')[0]![1]!.body))).toEqual({
      originCenterId: 'c1',
      destinationLocationId: 'p2',
      windowTemplateId: 't1',
      date: '2026-12-30',
      cargoKg: 300,
    })
  })

  it('muestra el 422 por campo del origen o la plantilla', async () => {
    servidor((_u, metodo) =>
      metodo === 'POST'
        ? respuestaJson(
            { status: 422, detail: 'El centro está de baja', field: 'originCenterId' },
            422,
          )
        : undefined,
    )
    pantalla()
    await screen.findByText('Bodega Norte')
    fireEvent.click(screen.getByRole('button', { name: 'Nueva entrega' }))
    fireEvent.change(screen.getByLabelText('Tipo de origen'), { target: { value: 'centro' } })
    await elegir(/^Origen/, /^CD Norte/)
    await elegir(/^Destino/, /^Cliente Sur/)
    fireEvent.change(screen.getByLabelText(/Inicio/), { target: { value: '2026-12-22T14:00' } })
    fireEvent.change(screen.getByLabelText(/Fin/), { target: { value: '2026-12-22T16:00' } })
    fireEvent.change(screen.getByLabelText(/Carga/), { target: { value: '300' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear entrega' }))

    expect(await screen.findByText('El centro está de baja')).toBeInTheDocument()
  })

  it('asigna un vehículo y recarga la lista', async () => {
    servidor((_u, metodo) =>
      metodo === 'PUT' ? respuestaJson({ ...ENTREGA, vehicleId: 'v1' }) : undefined,
    )
    pantalla()
    await abrirVehiculos()
    expect(screen.queryByRole('option', { name: /PCD-5678/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('option', { name: /^PBA-1234/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Asignar' }))

    await waitFor(() => expect(llamadas('PUT')).toHaveLength(1))
    expect(String(llamadas('PUT')[0]![0])).toMatch(/\/deliveries\/e1\/vehicle$/)
    expect(JSON.parse(String(llamadas('PUT')[0]![1]!.body))).toEqual({ vehicleId: 'v1' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('filtra por estado con GET /deliveries?status y pagina', async () => {
    const ENTREGADA = { ...ENTREGA, id: 'e2', vehicleId: 'v1', status: 'DELIVERED' }
    servidor((u) =>
      u.includes('status=DELIVERED')
        ? respuestaJson({ items: [ENTREGADA], page: 0, size: 10, total: 60 })
        : undefined,
    )
    pantalla()
    await screen.findByText('Sin asignar')

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'DELIVERED' } })

    expect(await screen.findByText('PBA-1234')).toBeInTheDocument()
    expect(screen.getByText('1–10 de 60')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /vehículo de la entrega/ })).toBeNull()
    const url = String(fetchMock.mock.calls.at(-1)![0])
    expect(url).toContain('/deliveries?status=DELIVERED&page=0&size=10')
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    await waitFor(() =>
      expect(String(fetchMock.mock.calls.at(-1)![0])).toContain('status=DELIVERED&page=1&size=10'),
    )
  })

  it('una no entregada muestra su motivo, sin acciones, y se puede filtrar', async () => {
    const FALLIDA = {
      ...ENTREGA,
      vehicleId: 'v1',
      status: 'NOT_DELIVERED',
      failureReason: 'RECIPIENT_ABSENT',
    }
    servidor((u) => (u.includes('/deliveries?') ? pagina([FALLIDA]) : undefined))
    pantalla()

    expect(await screen.findByText('No entregada', { selector: '.a-badge' })).toHaveClass('is-er')
    expect(screen.getByText('Destinatario ausente')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /vehículo de la entrega/ })).toBeNull()
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'NOT_DELIVERED' } })
    await waitFor(() =>
      expect(String(fetchMock.mock.calls.at(-1)![0])).toContain('status=NOT_DELIVERED'),
    )
  })

  it('muestra el 422 de cargoKg cuando la carga excede la capacidad', async () => {
    servidor((_u, metodo) =>
      metodo === 'PUT'
        ? respuestaJson(
            { status: 422, field: 'cargoKg', detail: 'La carga supera la capacidad del vehículo' },
            422,
          )
        : undefined,
    )
    pantalla()
    await abrirVehiculos()
    fireEvent.click(screen.getByRole('option', { name: /^PBA-1234/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Asignar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La carga supera la capacidad del vehículo',
    )
    expect(campo(/^Vehículo/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('muestra el conflicto al asignar un vehículo no disponible', async () => {
    servidor((_u, metodo) =>
      metodo === 'PUT'
        ? respuestaJson({ status: 409, detail: 'El vehículo no está disponible' }, 409)
        : undefined,
    )
    pantalla()
    await abrirVehiculos()
    fireEvent.click(screen.getByRole('option', { name: /^PBA-1234/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Asignar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('El vehículo no está disponible')
  })

  it('la carga ignora decimales, comas y lo que pasa de seis dígitos', async () => {
    servidor((_u, metodo) => (metodo === 'POST' ? respuestaJson(ENTREGA, 201) : undefined))
    pantalla()
    await screen.findByText('Bodega Norte')
    fireEvent.click(screen.getByRole('button', { name: 'Nueva entrega' }))
    const carga = screen.getByLabelText(/Carga/)
    fireEvent.change(carga, { target: { value: '12' } })
    fireEvent.change(carga, { target: { value: '12,' } })
    fireEvent.change(carga, { target: { value: '12,5' } })
    fireEvent.change(carga, { target: { value: '1.5' } })
    fireEvent.change(carga, { target: { value: '1234567' } })
    expect(carga).toHaveValue('12')
    await elegir(/^Origen/, /^Bodega Norte/)
    await elegir(/^Destino/, /^Cliente Sur/)
    fireEvent.change(screen.getByLabelText(/Inicio/), { target: { value: '2026-12-22T14:00' } })
    fireEvent.change(screen.getByLabelText(/Fin/), { target: { value: '2026-12-22T16:00' } })
    fireEvent.change(carga, { target: { value: '100001' } })
    fireEvent.blur(carga)
    expect(screen.getByRole('button', { name: 'Crear entrega' })).toBeDisabled()
    fireEvent.change(carga, { target: { value: '100000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear entrega' }))

    await waitFor(() => expect(llamadas('POST')).toHaveLength(1))
    expect(JSON.parse(String(llamadas('POST')[0]![1]!.body))).toMatchObject({ cargoKg: 100000 })
  })

  it('no deja asignar sin elegir vehículo', async () => {
    servidor(() => undefined)
    pantalla()
    await abrirVehiculos()

    expect(screen.getByRole('button', { name: 'Asignar' })).toBeDisabled()
    fireEvent.click(screen.getByRole('option', { name: /^PBA-1234/ }))
    expect(screen.getByRole('button', { name: 'Asignar' })).toBeEnabled()
  })

  it('ofrece todos los vehículos asignables y explica los que no', async () => {
    servidor((u) =>
      u.includes('/deliveries/assignable-vehicles')
        ? respuestaJson([
            vehiculo('v1', 'PBA-1234', 'IDLE', 1000),
            vehiculo('v3', 'PCA-0003', 'IDLE', 100),
            vehiculo('v4', 'PCA-0004', 'MAINTENANCE', 1000),
          ])
        : undefined,
    )
    pantalla()
    await abrirVehiculos()

    expect(
      screen.getByRole('option', { name: /PBA-1234.*Camión · Disponible · 1000 kg/ }),
    ).not.toHaveAttribute('aria-disabled')
    expect(screen.getByRole('option', { name: /PCA-0003.*No admite 300 kg/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(screen.getByRole('option', { name: /PCA-0004.*No recibe entregas/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  it('sin filtros pide las que faltan por asignar, y por vehículo y fechas las filtra el servidor', async () => {
    servidor(() => undefined)
    pantalla()
    await screen.findByText('Sin asignar')
    const ultima = () =>
      new URL(
        fetchMock.mock.calls.map(([u]) => String(u)).findLast((u) => u.includes('/deliveries?'))!,
      ).searchParams
    expect(ultima().get('unassigned')).toBe('true')
    expect(ultima().get('order')).toBe('asc')

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-01' } })
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-12-02' } })
    await waitFor(() => expect(ultima().get('hasta')).toBe('2026-12-03T05:00:00.000Z'))
    expect(ultima().get('desde')).toBe('2026-12-01T05:00:00.000Z')

    fireEvent.click(screen.getByRole('button', { name: 'Más filtros' }))
    await elegir(/^Vehículo/, /^PBA-1234/)
    await waitFor(() => expect(ultima().get('vehicleId')).toBe('v1'))
    expect(ultima().get('unassigned')).toBeNull()
  })

  it('el vehículo actual que ya no está en la lista se ve por su placa', async () => {
    servidor((u) => {
      if (u.includes('/deliveries?')) return pagina([{ ...ENTREGA, vehicleId: 'v9' }])
      if (u.includes('/vehicles/v9/detail')) {
        return respuestaJson({ id: 'v9', plate: 'PBB-0009', status: 'DECOMMISSIONED' })
      }
      return undefined
    })
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: /Cambiar vehículo/ }))

    await waitFor(() => expect(campo(/^Vehículo/)).toHaveValue('PBB-0009'))
  })
})
