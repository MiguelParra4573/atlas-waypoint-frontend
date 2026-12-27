import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../auth/testing'
import { FlotaPage } from './FlotaPage'
import { useFlotaStore } from './flotaStore'
import { mapaFalso } from './mapaDePrueba'
import { MARGEN_SALIR_MS, RETARDO_APARECER_MS } from './seleccionStore'
import { avisoDe } from './testing'

vi.mock('@microsoft/fetch-event-source', () => ({
  fetchEventSource: vi.fn(() => new Promise(() => undefined)),
}))
vi.mock('react-leaflet', async () => (await import('./mapaDePrueba')).reactLeafletFalso)

const A = '11111111-1111-1111-1111-111111111111'
const B = '22222222-2222-2222-2222-222222222222'
/** Cada vehículo se distingue en el mapa de prueba por su latitud. */
const LAT_A = -0.11
const LAT_B = -0.22

const vehiculo = (vehicleId: string, plate: string, lat: number, extra: object = {}) => ({
  vehicleId,
  ts: new Date().toISOString(),
  lat,
  lon: -78.47,
  speedKmh: 55,
  headingDeg: 90,
  plate,
  status: 'ACTIVE',
  ...extra,
})

const detalle = (id: string) => ({
  id,
  plate: id === A ? 'PBA-0091' : 'PBB-0002',
  type: 'Camión',
  status: 'ACTIVE',
  deliveryId: 'e1',
  deliveryStatus: 'IN_TRANSIT',
  driverName: id === A ? 'Ana Pérez' : null,
})

const alertaDeVehiculo = (id: string, extra: object = {}) => ({
  id,
  type: 'LONG_STOP',
  severity: 'MEDIUM',
  status: 'ACTIVE',
  triggeredAt: '2026-12-21T09:00:00Z',
  resolvedAt: null,
  ...extra,
})

let alertasDelVehiculo: unknown[] = []
let instantanea: unknown[] = []

function servidor() {
  fetchMock.mockImplementation((url) => {
    const ruta = String(url)
    if (ruta.includes('/fleet/snapshot')) return Promise.resolve(respuestaJson(instantanea))
    if (ruta.includes('/detail'))
      return Promise.resolve(respuestaJson(detalle(ruta.includes(A) ? A : B)))
    if (/\/vehicles\/[^/]+\/alerts/.test(ruta))
      return Promise.resolve(respuestaJson(alertasDelVehiculo))
    if (ruta.includes('/fleet/pico-y-placa'))
      return Promise.resolve(
        respuestaJson(
          avisoDe(ruta.split('date=')[1] ?? '', { vehicles: [{ id: A, plate: 'PBA-0091' }] }),
        ),
      )
    return Promise.resolve(respuestaJson({ items: [], page: 0, size: 200, total: 0 }))
  })
}

async function pantalla() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={['/flota']}>
        <Routes>
          <Route path="/flota" element={<FlotaPage />} />
          <Route path="/vehiculos/:id" element={<h1>Detalle</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await screen.findByRole('button', { name: /^PBA-0091/ })
}

const circulo = (lat: number, radio = 7) =>
  screen.getByTestId(new RegExp(`^circulo ${lat} radio ${radio}$`))
const circuloDe = (lat: number) => screen.getByTestId(new RegExp(`^circulo ${lat} radio (7|10)$`))
const tarjeta = () => screen.queryByRole('dialog')
const fila = (placa: string) => screen.getByRole('button', { name: new RegExp(`^${placa}`) })
const pedidas = (parte: RegExp) => fetchMock.mock.calls.filter(([u]) => parte.test(String(u)))
const DETALLE = /\/detail$/
const ALERTAS = /\/vehicles\/[^/]+\/alerts$/
const avanzar = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

/** Simula un navegador donde se cumplen esas consultas de medios. */
function medios(...cumplidas: string[]) {
  vi.stubGlobal('matchMedia', (consulta: string) => ({
    matches: cumplidas.some((c) => consulta.includes(c)),
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  alertasDelVehiculo = []
  instantanea = [vehiculo(A, 'PBA-0091', LAT_A), vehiculo(B, 'PBB-0002', LAT_B)]
  servidor()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  fetchMock.mockReset()
  mapaFalso.flyTo.mockClear()
  mapaFalso.setView.mockClear()
  vi.unstubAllGlobals()
  useFlotaStore.getState().reiniciar()
  useSessionStore.getState().clear()
})

describe('tarjeta con el puntero', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))

  it('aparece tras un instante sobre el círculo y se va al salir', async () => {
    await pantalla()
    fireEvent.mouseOver(circulo(LAT_A))
    await avanzar(RETARDO_APARECER_MS - 50)
    expect(tarjeta()).toBeNull()
    expect(pedidas(DETALLE)).toHaveLength(0)

    await avanzar(60)
    expect(tarjeta()).toHaveAccessibleName('Vehículo PBA-0091')
    expect(within(tarjeta()!).queryByRole('button', { name: 'Cerrar' })).toBeNull()

    fireEvent.mouseOut(circuloDe(LAT_A))
    await avanzar(MARGEN_SALIR_MS + 10)
    expect(tarjeta()).toBeNull()
  })

  it('rozar un círculo no pide nada', async () => {
    await pantalla()
    fireEvent.mouseOver(circulo(LAT_A))
    await avanzar(50)
    fireEvent.mouseOut(circuloDe(LAT_A))
    await avanzar(1000)
    expect(tarjeta()).toBeNull()
    expect(pedidas(DETALLE)).toHaveLength(0)
  })

  it('hay margen para llegar a la tarjeta', async () => {
    await pantalla()
    fireEvent.mouseOver(circulo(LAT_A))
    await avanzar(RETARDO_APARECER_MS)
    fireEvent.mouseOut(circuloDe(LAT_A))
    await avanzar(100)
    fireEvent.mouseEnter(tarjeta()!)
    await avanzar(1000)
    expect(tarjeta()).not.toBeNull()
    fireEvent.mouseLeave(tarjeta()!)
    await avanzar(MARGEN_SALIR_MS + 10)
    expect(tarjeta()).toBeNull()
  })

  it('pulsar la fija, con una sola petición de detalle y las alertas solo entonces', async () => {
    await pantalla()
    fireEvent.mouseOver(circulo(LAT_A))
    await avanzar(RETARDO_APARECER_MS)
    expect(await within(tarjeta()!).findByText('Ana Pérez')).toBeInTheDocument()
    expect(pedidas(ALERTAS)).toHaveLength(0)

    fireEvent.click(circuloDe(LAT_A))
    fireEvent.mouseOut(circuloDe(LAT_A))
    await avanzar(1000)

    expect(tarjeta()).not.toBeNull()
    expect(await within(tarjeta()!).findByText('Ninguna.')).toBeInTheDocument()
    expect(pedidas(DETALLE)).toHaveLength(1)
    expect(pedidas(ALERTAS)).toHaveLength(1)

    // Con una fijada, pasar por otro círculo no la cambia.
    fireEvent.mouseOver(circulo(LAT_B))
    await avanzar(1000)
    expect(tarjeta()).toHaveAccessibleName('Vehículo PBA-0091')

    fireEvent.click(circuloDe(LAT_B))
    expect(tarjeta()).toHaveAccessibleName('Vehículo PBB-0002')
  })

  it('volver a abrirla antes de 30 segundos no repite la petición', async () => {
    await pantalla()
    fireEvent.click(circulo(LAT_A))
    await within(tarjeta()!).findByText('Ana Pérez')
    fireEvent.click(within(tarjeta()!).getByRole('button', { name: 'Cerrar' }))
    fireEvent.click(circulo(LAT_A))
    expect(within(tarjeta()!).getByText('Ana Pérez')).toBeInTheDocument()
    expect(pedidas(DETALLE)).toHaveLength(1)
  })
})

describe('tarjeta fijada', () => {
  it('se cierra con la X y con Escape', async () => {
    await pantalla()
    fireEvent.click(circulo(LAT_A))
    fireEvent.click(within(tarjeta()!).getByRole('button', { name: 'Cerrar' }))
    expect(tarjeta()).toBeNull()

    fireEvent.click(circulo(LAT_A))
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(tarjeta()).toBeNull()
  })

  it('reúne placa, estado, velocidad, conductor, entrega, señal, rumbo y pico y placa', async () => {
    await pantalla()
    fireEvent.click(circulo(LAT_A))
    const t = within(tarjeta()!)

    expect(t.getByRole('heading', { name: 'PBA-0091' })).toBeInTheDocument()
    expect(t.getByRole('img', { name: 'Velocidad: 55 kilómetros por hora' })).toBeInTheDocument()
    expect(t.getByText('Activo')).toBeInTheDocument()
    expect(await t.findByText('Camión')).toBeInTheDocument()
    expect(t.getByText('Ana Pérez')).toBeInTheDocument()
    expect(t.getByText('En tránsito')).toBeInTheDocument()
    expect(t.getByText('Este')).toBeInTheDocument()
    expect(await t.findByText(/Pico y placa hoy: 06:00 a 09:30/)).toBeInTheDocument()
    fireEvent.click(t.getByRole('button', { name: 'Ver detalle' }))
    expect(await screen.findByRole('heading', { name: 'Detalle' })).toBeInTheDocument()
  })

  it('el tacómetro sigue cada lectura en vivo', async () => {
    await pantalla()
    fireEvent.click(circulo(LAT_A))
    act(() =>
      useFlotaStore.getState().aplicarEvento({
        schemaVersion: 1,
        tipo: 'position',
        vehicleId: A,
        datos: { lat: LAT_A, lon: -78.4, speedKmh: 132, ts: new Date().toISOString() },
      }),
    )
    expect(
      within(tarjeta()!).getByRole('img', { name: 'Velocidad: 132 kilómetros por hora' }),
    ).toBeInTheDocument()
  })

  it('sin señal no presenta la última velocidad como actual', async () => {
    instantanea = [vehiculo(A, 'PBA-0091', LAT_A, { ts: '2020-01-01T00:00:00Z' })]
    await pantalla()
    fireEvent.click(circulo(LAT_A))
    const t = within(tarjeta()!)
    expect(
      t.getByRole('img', { name: 'Sin señal. Última velocidad: 55 kilómetros por hora' }),
    ).toBeInTheDocument()
    expect(t.getByText(/días · sin señal$/)).toBeInTheDocument()
  })

  it('lista hasta tres alertas abiertas, la más grave primero', async () => {
    alertasDelVehiculo = [
      alertaDeVehiculo('a1', { type: 'LONG_STOP' }),
      alertaDeVehiculo('a2', {
        type: 'SPEEDING',
        severity: 'HIGH',
        measuredValue: 78,
        thresholdValue: 50,
        zoneName: 'Quito Norte',
      }),
      alertaDeVehiculo('a3', { type: 'NO_SIGNAL', status: 'ACKNOWLEDGED' }),
      alertaDeVehiculo('a4', { type: 'OFF_HOURS', severity: 'LOW' }),
      alertaDeVehiculo('a5', { type: 'ZONE_ENTRY', severity: 'LOW' }),
      alertaDeVehiculo('a6', { type: 'GEOFENCE_EXIT', status: 'RESOLVED' }),
    ]
    await pantalla()
    fireEvent.click(circulo(LAT_A))

    const lista = within(within(tarjeta()!).getByRole('region', { name: 'Alertas abiertas' }))
    expect(await lista.findByText('y 2 más')).toBeInTheDocument()
    const filas = lista.getAllByRole('button')
    expect(filas).toHaveLength(3)
    expect(filas[0]).toHaveTextContent('78 km/h en zona de 50 · Quito Norte')
    expect(lista.queryByText('Salió de la zona permitida')).not.toBeInTheDocument()
  })

  it('pulsar una alerta la despliega y permite reconocerla', async () => {
    useSessionStore.getState().setAccessToken(jwtDePrueba(['RECONOCER_ALERTAS']))
    alertasDelVehiculo = [alertaDeVehiculo('a1')]
    await pantalla()
    fireEvent.click(circulo(LAT_A))
    fireEvent.click(await within(tarjeta()!).findByRole('button', { name: /Estuvo detenido/ }))

    const foco = within(within(tarjeta()!).getByRole('region', { name: 'Alerta seleccionada' }))
    expect(foco.getByText('Parada prolongada')).toBeInTheDocument()
    expect(await foco.findByText('Ana Pérez')).toBeInTheDocument()
    // El conductor no se repite fuera del bloque de la alerta.
    expect(within(tarjeta()!).getAllByText('Ana Pérez')).toHaveLength(1)

    alertasDelVehiculo = [alertaDeVehiculo('a1', { status: 'ACKNOWLEDGED' })]
    fireEvent.click(foco.getByRole('button', { name: 'Reconocer' }))

    expect(await foco.findByText('Reconocida')).toBeInTheDocument()
    expect(foco.queryByRole('button', { name: 'Reconocer' })).not.toBeInTheDocument()
    expect(pedidas(/\/alerts\/a1\/acknowledge$/)).toHaveLength(1)
  })
})

describe('lista y teclado', () => {
  it('pulsar una fila acerca el mapa, la marca y fija su tarjeta', async () => {
    await pantalla()
    fireEvent.click(fila('PBA-0091'))

    expect(mapaFalso.flyTo).toHaveBeenCalledTimes(1)
    expect(mapaFalso.setView).not.toHaveBeenCalled()
    expect(fila('PBA-0091')).toHaveAttribute('aria-current', 'true')
    expect(tarjeta()).toHaveFocus()
    expect(screen.getByTestId(`aro ${LAT_A}`)).toBeInTheDocument()
  })

  it('con movimiento reducido el mapa salta en vez de volar', async () => {
    medios('prefers-reduced-motion')
    await pantalla()
    fireEvent.click(fila('PBA-0091'))

    expect(mapaFalso.setView).toHaveBeenCalledTimes(1)
    expect(mapaFalso.flyTo).not.toHaveBeenCalled()
  })

  it('señalar o enfocar una fila resalta su círculo y escribe su placa', async () => {
    await pantalla()
    fireEvent.mouseEnter(fila('PBB-0002').closest('li')!)
    expect(screen.getByTestId(`aro ${LAT_B}`)).toBeInTheDocument()
    expect(screen.getByTestId('placa-fija')).toHaveTextContent('PBB-0002')
    fireEvent.mouseLeave(fila('PBB-0002').closest('li')!)
    expect(screen.queryByTestId(`aro ${LAT_B}`)).not.toBeInTheDocument()

    act(() => fila('PBA-0091').focus())
    expect(screen.getByTestId(`aro ${LAT_A}`)).toBeInTheDocument()
  })

  it('Escape devuelve el foco a la fila', async () => {
    await pantalla()
    act(() => fila('PBA-0091').focus())
    fireEvent.click(fila('PBA-0091'))
    fireEvent.keyDown(tarjeta()!, { key: 'Escape' })

    expect(tarjeta()).toBeNull()
    expect(fila('PBA-0091')).toHaveFocus()
  })

  it('cada fila tiene aparte su botón Ver detalle', async () => {
    await pantalla()
    fireEvent.click(screen.getByRole('button', { name: 'Ver detalle de PBB-0002' }))
    expect(await screen.findByRole('heading', { name: 'Detalle' })).toBeInTheDocument()
    expect(document.querySelector('button button')).toBeNull()
  })

  it('el vehículo fijado sigue en el mapa aunque la búsqueda lo saque de la lista', async () => {
    await pantalla()
    fireEvent.click(fila('PBA-0091'))
    fireEvent.change(screen.getByLabelText('Buscar placa'), { target: { value: 'pbb' } })
    expect(circuloDe(LAT_A)).toBeInTheDocument()
  })
})

describe('placas en el mapa', () => {
  afterEach(() => mapaFalso.getZoom.mockReturnValue(12))

  it('de lejos solo salen al pasar el puntero', async () => {
    await pantalla()
    expect(screen.queryByTestId('placa-fija')).not.toBeInTheDocument()
    expect(screen.getAllByTestId('placa')).toHaveLength(2)
  })

  it('de cerca se escriben, sin montarse unas sobre otras', async () => {
    mapaFalso.getZoom.mockReturnValue(15)
    await pantalla()
    // En el mapa de prueba los dos caen en el mismo píxel: solo cabe una.
    expect(screen.getAllByTestId('placa-fija')).toHaveLength(1)
  })
})

describe('en el celular', () => {
  it('el puntero no abre nada y un toque abre la hoja inferior', async () => {
    medios('max-width')
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await pantalla()
    fireEvent.mouseOver(circulo(LAT_A))
    await avanzar(1000)
    expect(tarjeta()).toBeNull()

    // La zona de toque, invisible, agranda lo que se puede pulsar.
    fireEvent.click(circulo(LAT_A, 20))
    expect(tarjeta()?.parentElement).toHaveClass('tarjeta-flotante--hoja')
  })
})
