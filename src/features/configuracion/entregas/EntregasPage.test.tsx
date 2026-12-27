import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
const VEHICULOS = [
  { vehicleId: 'v1', plate: 'PBA-1234', status: 'IDLE' },
  { vehicleId: 'v2', plate: 'PCD-5678', status: 'DECOMMISSIONED' },
]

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
    if (u.includes('/deliveries/pending')) return Promise.resolve(pagina([ENTREGA]))
    if (u.includes('/distribution-centers')) return Promise.resolve(pagina(CENTROS))
    if (u.includes('/delivery-window-templates')) return Promise.resolve(pagina(PLANTILLAS))
    if (u.includes('/locations')) return Promise.resolve(pagina(PUNTOS))
    return Promise.resolve(respuestaJson(VEHICULOS))
  })
}

function pantalla() {
  render(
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
    </QueryClientProvider>,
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
    await screen.findAllByRole('option', { name: 'Cliente Sur' })
    fireEvent.change(screen.getByLabelText(/Origen/), { target: { value: 'p1' } })
    fireEvent.change(screen.getByLabelText(/Destino/), { target: { value: 'p2' } })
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
    await screen.findAllByRole('option', { name: 'Cliente Sur' })
    fireEvent.change(screen.getByLabelText(/Origen/), { target: { value: 'p1' } })
    fireEvent.change(screen.getByLabelText(/Destino/), { target: { value: 'p1' } })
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
    await screen.findAllByRole('option', { name: 'Cliente Sur' })
    fireEvent.change(screen.getByLabelText('Tipo de origen'), { target: { value: 'centro' } })
    await screen.findByRole('option', { name: 'CD Norte' })
    expect(screen.queryByRole('option', { name: 'CD Viejo' })).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/^Origen/), { target: { value: 'c1' } })
    fireEvent.change(screen.getByLabelText(/Destino/), { target: { value: 'p2' } })
    fireEvent.change(screen.getByLabelText('Ventana'), { target: { value: 'plantilla' } })
    expect(screen.queryByLabelText(/Inicio/)).not.toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /Vieja/ })).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/Plantilla/), { target: { value: 't1' } })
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
    await screen.findAllByRole('option', { name: 'Cliente Sur' })
    fireEvent.change(screen.getByLabelText('Tipo de origen'), { target: { value: 'centro' } })
    await screen.findByRole('option', { name: 'CD Norte' })
    fireEvent.change(screen.getByLabelText(/^Origen/), { target: { value: 'c1' } })
    fireEvent.change(screen.getByLabelText(/Destino/), { target: { value: 'p2' } })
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
    fireEvent.click(await screen.findByRole('button', { name: /Asignar vehículo/ }))
    await screen.findByRole('option', { name: 'PBA-1234 · Disponible' })
    expect(screen.queryByRole('option', { name: /PCD-5678/ })).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/^Vehículo/), { target: { value: 'v1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Asignar' }))

    await waitFor(() => expect(llamadas('PUT')).toHaveLength(1))
    expect(String(llamadas('PUT')[0]![0])).toMatch(/\/deliveries\/e1\/vehicle$/)
    expect(JSON.parse(String(llamadas('PUT')[0]![1]!.body))).toEqual({ vehicleId: 'v1' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('filtra por estado con GET /deliveries?status y pagina', async () => {
    const ENTREGADA = { ...ENTREGA, id: 'e2', vehicleId: 'v1', status: 'DELIVERED' }
    servidor((u) =>
      u.includes('/deliveries?status=DELIVERED')
        ? respuestaJson({ items: [ENTREGADA], page: 0, size: 10, total: 60 })
        : undefined,
    )
    pantalla()
    await screen.findByText('Sin asignar')

    fireEvent.click(screen.getByRole('button', { name: 'Entregada' }))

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
    fireEvent.click(await screen.findByRole('button', { name: /Asignar vehículo/ }))
    await screen.findByRole('option', { name: 'PBA-1234 · Disponible' })
    fireEvent.change(screen.getByLabelText(/^Vehículo/), { target: { value: 'v1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Asignar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La carga supera la capacidad del vehículo',
    )
    expect(screen.getByLabelText(/^Vehículo/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('muestra el conflicto al asignar un vehículo no disponible', async () => {
    servidor((_u, metodo) =>
      metodo === 'PUT'
        ? respuestaJson({ status: 409, detail: 'El vehículo no está disponible' }, 409)
        : undefined,
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: /Asignar vehículo/ }))
    await screen.findByRole('option', { name: 'PBA-1234 · Disponible' })
    fireEvent.change(screen.getByLabelText(/^Vehículo/), { target: { value: 'v1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Asignar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('El vehículo no está disponible')
  })

  it('la carga ignora decimales, comas y lo que pasa de seis dígitos', async () => {
    servidor((_u, metodo) => (metodo === 'POST' ? respuestaJson(ENTREGA, 201) : undefined))
    pantalla()
    await screen.findByText('Bodega Norte')
    fireEvent.click(screen.getByRole('button', { name: 'Nueva entrega' }))
    await screen.findAllByRole('option', { name: 'Cliente Sur' })
    const carga = screen.getByLabelText(/Carga/)
    fireEvent.change(carga, { target: { value: '12' } })
    fireEvent.change(carga, { target: { value: '12,' } })
    fireEvent.change(carga, { target: { value: '12,5' } })
    fireEvent.change(carga, { target: { value: '1.5' } })
    fireEvent.change(carga, { target: { value: '1234567' } })
    expect(carga).toHaveValue('12')
    fireEvent.change(screen.getByLabelText(/Origen/), { target: { value: 'p1' } })
    fireEvent.change(screen.getByLabelText(/Destino/), { target: { value: 'p2' } })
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
    fireEvent.click(await screen.findByRole('button', { name: /Asignar vehículo/ }))
    await screen.findByRole('option', { name: 'PBA-1234 · Disponible' })

    expect(screen.getByRole('button', { name: 'Asignar' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/^Vehículo/), { target: { value: 'v1' } })
    expect(screen.getByRole('button', { name: 'Asignar' })).toBeEnabled()
  })
})
