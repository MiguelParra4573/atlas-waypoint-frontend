import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { ToastProvider } from '../../../shared/ui/Toast'
import { validarImei } from '../../../shared/validacion'
import { SeccionContext } from '../seccionActual'
import { DispositivosPage } from './DispositivosPage'

const IMEI_OK = '490154203237518'
const DISPOSITIVOS = [
  { id: 'g1', imei: IMEI_OK, model: 'Teltonika', vehicleId: 'v1', active: true, tieneToken: true },
  {
    id: 'g2',
    imei: '356938035643809',
    model: 'Queclink',
    vehicleId: null,
    active: true,
    tieneToken: false,
  },
  {
    id: 'g3',
    imei: '352099001761481',
    model: 'Viejo',
    vehicleId: null,
    active: false,
    tieneToken: false,
  },
]
const VEHICULOS = [
  { id: 'v1', plate: 'PBA-1234', type: 'CAMION', capacityKg: 1000, status: 'IDLE' },
  { id: 'v2', plate: 'PCD-5678', type: 'CAMION', capacityKg: 1000, status: 'IDLE' },
]
const pagina = (items: unknown[]) =>
  respuestaJson({ items, page: 0, size: 200, total: items.length })
const llamadas = (metodo: string) =>
  fetchMock.mock.calls.filter(([, init]) => (init?.method ?? 'GET') === metodo)

function servidor(extra: (metodo: string, url: string) => Response | undefined = () => undefined) {
  fetchMock.mockImplementation((url, init) => {
    const u = String(url)
    const metodo = init?.method ?? 'GET'
    const r = extra(metodo, u)
    if (r) return Promise.resolve(r)
    if (metodo !== 'GET') return Promise.resolve(respuestaJson(DISPOSITIVOS[0]))
    return Promise.resolve(pagina(u.includes('/gps-devices') ? DISPOSITIVOS : VEHICULOS))
  })
}

function pantalla() {
  render(
    <MemoryRouter>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ToastProvider>
          <SeccionContext
            value={{ etiqueta: 'Dispositivos GPS', grupo: 'Flota', permiso: 'GESTIONAR_FLOTA' }}
          >
            <DispositivosPage />
          </SeccionContext>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('DispositivosPage', () => {
  beforeEach(() => vi.stubGlobal('fetch', fetchMock))
  afterEach(() => {
    fetchMock.mockReset()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('lista los activos con su placa o "Sin asignar" y filtra por inactivos', async () => {
    servidor()
    pantalla()

    const fila = within(await screen.findByRole('row', { name: new RegExp(IMEI_OK) }))
    expect(await fila.findByText('PBA-1234')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('Sin asignar')).toBeInTheDocument()
    expect(screen.queryByText('Viejo')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'inactivos' } })
    expect(screen.getByText('Viejo')).toBeInTheDocument()
  })

  it('muestra la última señal, se actualiza sola y avisa del rechazo posterior', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(new Date('2026-12-26T15:00:00Z'))
    const senal = { receivedAt: '2026-12-26T14:59:50Z', source: 'CELULAR' }
    servidor((metodo, url) =>
      metodo === 'GET' && url.includes('/gps-devices')
        ? pagina([
            {
              ...DISPOSITIVOS[0],
              lastSignal: senal,
              lastRejection: { at: '2026-12-26T14:00:00Z', reason: 'TOKEN_INVALIDO' },
            },
            {
              ...DISPOSITIVOS[1],
              lastSignal: null,
              lastRejection: { at: '2026-12-26T14:57:00Z', reason: 'SIN_VEHICULO' },
            },
          ])
        : undefined,
    )
    pantalla()

    const una = within(await screen.findByRole('row', { name: new RegExp(IMEI_OK) }))
    const otra = within(screen.getByRole('row', { name: /356938035643809/ }))
    expect(una.getByText(/^hace 1\d s$/)).toBeInTheDocument()
    expect(una.queryByText(/Rechazado/)).not.toBeInTheDocument()
    expect(otra.getByText('Nunca')).toBeInTheDocument()
    expect(otra.getByText(/Rechazado hace 3 min: sin vehículo asignado/)).toBeInTheDocument()

    await act(() => vi.advanceTimersByTimeAsync(60_000))
    expect(una.getByText('hace 1 min')).toBeInTheDocument()
    vi.useRealTimers()
  })

  it('valida el IMEI con Luhn y el modelo antes de enviar', async () => {
    servidor()
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo dispositivo' }))
    const imei = within(screen.getByRole('dialog')).getByLabelText(/IMEI/)
    fireEvent.change(imei, { target: { value: '490154203237519' } })
    fireEvent.blur(imei)
    fireEvent.change(screen.getByLabelText(/Modelo/), { target: { value: 'X' } })

    expect(screen.getByText(/IMEI inválido/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Crear dispositivo' })).toBeDisabled()
    fireEvent.change(imei, { target: { value: '4901 5420-3237 518' } })
    expect(screen.getByRole('button', { name: 'Crear dispositivo' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Crear dispositivo' }))

    await waitFor(() => expect(llamadas('POST')).toHaveLength(1))
    expect(JSON.parse(String(llamadas('POST')[0]![1]!.body))).toEqual({
      imei: IMEI_OK,
      model: 'X',
    })
  })

  it('el tipo Celular genera un IMEI válido y precarga el modelo', async () => {
    servidor()
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo dispositivo' }))
    expect(screen.queryByRole('button', { name: 'Generar identificador' })).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/Tipo de dispositivo/), { target: { value: 'celular' } })
    fireEvent.click(screen.getByRole('button', { name: 'Generar identificador' }))

    const imei = (within(screen.getByRole('dialog')).getByLabelText(/IMEI/) as HTMLInputElement)
      .value
    expect(validarImei(imei)).toBeNull()
    expect(screen.getByLabelText(/Modelo/)).toHaveValue('Celular (Traccar Client)')
    fireEvent.click(screen.getByRole('button', { name: 'Crear dispositivo' }))
    await waitFor(() => expect(llamadas('POST')).toHaveLength(1))
    expect(JSON.parse(String(llamadas('POST')[0]![1]!.body))).toEqual({
      imei,
      model: 'Celular (Traccar Client)',
    })
  })

  it('un 409 por IMEI repetido se muestra en el campo', async () => {
    servidor((metodo) =>
      metodo === 'POST'
        ? respuestaJson({ status: 409, detail: 'El IMEI ya está registrado' }, 409)
        : undefined,
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo dispositivo' }))
    fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(/IMEI/), {
      target: { value: IMEI_OK },
    })
    fireEvent.change(screen.getByLabelText(/Modelo/), { target: { value: 'X' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear dispositivo' }))

    expect(await screen.findByText('El IMEI ya está registrado')).toBeInTheDocument()
  })

  it('edita con PUT', async () => {
    servidor()
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: `Editar ${IMEI_OK}` }))
    fireEvent.change(screen.getByLabelText(/Modelo/), { target: { value: 'FMB920' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => expect(llamadas('PUT')).toHaveLength(1))
    expect(String(llamadas('PUT')[0]![0])).toMatch(/\/gps-devices\/g1$/)
  })

  it('asigna un vehículo y muestra el 422 por campo', async () => {
    servidor((metodo) =>
      metodo === 'PUT'
        ? respuestaJson({ status: 422, detail: 'Vehículo retirado', field: 'vehicleId' }, 422)
        : undefined,
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Asignar 356938035643809' }))
    expect(screen.getByRole('button', { name: 'Asignar' })).toBeDisabled()
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('combobox', { name: /Vehículo/ }))
    fireEvent.click(await screen.findByRole('option', { name: /^PCD-5678/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Asignar' }))

    expect(await screen.findByText('Vehículo retirado')).toBeInTheDocument()
    expect(String(llamadas('PUT')[0]![0])).toMatch(/\/gps-devices\/g2\/vehicle$/)
    expect(JSON.parse(String(llamadas('PUT')[0]![1]!.body))).toEqual({ vehicleId: 'v2' })
  })

  it('libera con DELETE, da de baja y reactiva con PATCH', async () => {
    servidor((metodo) => (metodo === 'DELETE' ? new Response(null, { status: 204 }) : undefined))
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: `Liberar ${IMEI_OK}` }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Liberar' }),
    )
    await waitFor(() => expect(llamadas('DELETE')).toHaveLength(1))
    expect(String(llamadas('DELETE')[0]![0])).toMatch(/\/gps-devices\/g1\/vehicle$/)
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: `Dar de baja ${IMEI_OK}` }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Dar de baja' }),
    )
    await waitFor(() => expect(llamadas('PATCH')).toHaveLength(1))
    expect(JSON.parse(String(llamadas('PATCH')[0]![1]!.body))).toEqual({ active: false })
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'inactivos' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Reactivar 352099001761481' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Reactivar' }),
    )
    await waitFor(() => expect(llamadas('PATCH')).toHaveLength(2))
    expect(JSON.parse(String(llamadas('PATCH')[1]![1]!.body))).toEqual({ active: true })
  })

  it('indica bajo el modelo si ya hay dirección de celular', async () => {
    servidor()
    pantalla()
    const con = within(await screen.findByRole('row', { name: new RegExp(IMEI_OK) }))
    expect(con.getByText('Con dirección de celular')).toBeInTheDocument()
    const sin = within(screen.getByRole('row', { name: /356938035643809/ }))
    expect(sin.getByText('Sin dirección de celular')).toBeInTheDocument()
  })

  it('Conectar dispositivo abre la ventana, copia la URL y al cerrarla la olvida', async () => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } })
    servidor((metodo, url) => {
      if (metodo === 'POST' && url.endsWith('/gps-devices/g2/token'))
        return respuestaJson({ token: 'tok-123' })
      if (url.endsWith('/connection-guide'))
        return respuestaJson({
          phoneUrlBase: '',
          gateway: { host: '', enabled: false, brands: [] },
        })
      return undefined
    })
    pantalla()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Conectar dispositivo 356938035643809' }),
    )
    const ventana = within(screen.getByRole('dialog'))
    fireEvent.click(ventana.getByRole('button', { name: 'Celular' }))

    const url = 'http://localhost:8080/ingesta/osmand?token=tok-123'
    expect(await ventana.findByText(url)).toBeInTheDocument()
    fireEvent.click(ventana.getByRole('button', { name: 'Copiar url del servidor' }))
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith(url))
    expect(window.location.href).not.toContain('tok-123')

    fireEvent.click(ventana.getByRole('button', { name: 'Cerrar ventana' }))
    expect(screen.queryByText(url)).not.toBeInTheDocument()
  })

  it('el IMEI pegado con separadores no pierde dígitos y el modelo tiene tope', async () => {
    servidor()
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo dispositivo' }))
    const imei = within(screen.getByRole('dialog')).getByLabelText(/IMEI/)
    fireEvent.change(imei, { target: { value: '49-015420-323751-8' } })
    expect(imei).toHaveValue(IMEI_OK)
    fireEvent.change(imei, { target: { value: `${IMEI_OK}abc99` } })
    expect(imei).toHaveValue(IMEI_OK)
    const modelo = screen.getByLabelText(/Modelo/)
    expect(modelo).toHaveAttribute('maxlength', '80')
    fireEvent.change(modelo, { target: { value: 'm'.repeat(70) } })
    expect(screen.getByText('70/80')).toBeInTheDocument()
  })
})
