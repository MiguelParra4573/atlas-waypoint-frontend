import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useEffect } from 'react'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '../auth/sessionStore'
import { rutaEnMapa } from './enlaceMapa'
import { fetchMock, jwtDePrueba, respuestaJson } from '../auth/testing'
import { FlotaPage } from './FlotaPage'
import { useFlotaStore } from './flotaStore'
import { mapaFalso } from './mapaDePrueba'
import { MARGEN_SALIR_MS, RETARDO_APARECER_MS, useSeleccionStore } from './seleccionStore'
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
let alertasDeLaTorre: unknown[] = []
let totalDeAlertas: number | null = null
let instantanea: unknown[] = []
/** `null`: la petición de los totales falla. */
let totales: { openAlerts: number; unacknowledgedAlerts: number } | null = null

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
    if (ruta.includes('/alerts/inbox'))
      return Promise.resolve(
        totales ? respuestaJson(totales) : respuestaJson({ detail: 'sin totales' }, 500),
      )
    const total = totalDeAlertas ?? alertasDeLaTorre.length
    return Promise.resolve(respuestaJson({ items: alertasDeLaTorre, page: 0, size: 200, total }))
  })
}

function Ubicacion() {
  const { pathname, search } = useLocation()
  return <output data-testid="url">{pathname + search}</output>
}

/** Lo que la ficha de verdad hace al abrirse, y las dos formas de salir de ella. */
function Ficha() {
  const navegar = useNavigate()
  useEffect(() => useSeleccionStore.getState().recordar(A), [])
  return (
    <>
      <h1>Detalle</h1>
      <button type="button" onClick={() => void navegar(-1)}>
        Atrás
      </button>
      <button type="button" onClick={() => void navegar('/flota')}>
        Menú Torre
      </button>
    </>
  )
}

async function pantalla(entrada = '/flota') {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[entrada]}>
        <Ubicacion />
        <Routes>
          <Route path="/flota" element={<FlotaPage />} />
          <Route path="/vehiculos/:id" element={<Ficha />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await screen.findByRole('complementary')
}

const circulo = (lat: number, radio = 7) =>
  screen.getByTestId(new RegExp(`^circulo ${lat} radio ${radio}$`))
const circuloDe = (lat: number) => screen.getByTestId(new RegExp(`^circulo ${lat} radio (7|10)$`))
const tarjeta = () => screen.queryByRole('dialog')
/** La fila de Flota: el panel de alertas tiene botones que empiezan por la misma placa. */
const fila = (placa: string) =>
  within(screen.getByRole('complementary')).getByRole('button', {
    name: new RegExp(`^${placa}`),
  })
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
  alertasDeLaTorre = []
  totalDeAlertas = null
  totales = null
  localStorage.clear()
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
  useSeleccionStore.setState({ filtros: '', visto: null })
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

  async function previaDeA() {
    await pantalla()
    await avanzar(0)
    fireEvent.mouseOver(circulo(LAT_A))
    await avanzar(RETARDO_APARECER_MS)
    return within(tarjeta()!)
  }

  it('dice cuántas alertas abiertas hay y explica la peor, sin pedir nada más', async () => {
    alertasDeLaTorre = [
      { ...alertaDeVehiculo('p1'), vehicleId: A },
      {
        ...alertaDeVehiculo('p2', { type: 'SPEEDING', severity: 'HIGH', measuredValue: 90 }),
        vehicleId: A,
      },
      { ...alertaDeVehiculo('p3'), vehicleId: B },
    ]
    const t = await previaDeA()

    expect(t.getByText('2 alertas abiertas')).toBeInTheDocument()
    expect(t.getByText('90 km/h')).toBeInTheDocument()
    expect(t.getByText('Alta')).toBeInTheDocument()
    expect(pedidas(ALERTAS)).toHaveLength(0)
    expect(pedidas(/\/alerts\?/)).toHaveLength(1)
  })

  it('dice cuando no hay ninguna', async () => {
    const t = await previaDeA()
    expect(t.getByText('Sin alertas abiertas.')).toBeInTheDocument()
  })

  it('si la torre no las tiene todas, no afirma que no haya', async () => {
    totalDeAlertas = 636
    const t = await previaDeA()
    expect(t.queryByText('Sin alertas abiertas.')).not.toBeInTheDocument()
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

  it('el estado y la entrega salen del detalle y no se contradicen', async () => {
    const atender = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation((url, init) =>
      String(url).includes('/detail')
        ? Promise.resolve(
            respuestaJson({ ...detalle(A), status: 'IDLE', deliveryStatus: 'DELIVERED' }),
          )
        : atender(url, init),
    )
    await pantalla()
    fireEvent.click(circulo(LAT_A))
    const t = within(tarjeta()!)

    expect(t.getByText('Activo')).toBeInTheDocument()
    expect(await t.findByText('Disponible')).toBeInTheDocument()
    expect(t.queryByText('Activo')).not.toBeInTheDocument()
    expect(t.getByText('Sin entrega en curso')).toBeInTheDocument()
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
    expect(await lista.findByRole('link', { name: 'y 2 más' })).toHaveAttribute(
      'href',
      `/vehiculos/${A}`,
    )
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
    fireEvent.click(foco.getByRole('button', { name: 'Reconocer Parada prolongada de PBA-0091' }))

    expect(await foco.findByText('Reconocida')).toBeInTheDocument()
    expect(foco.queryByRole('button', { name: /^Reconocer/ })).not.toBeInTheDocument()
    expect(pedidas(/\/alerts\/a1\/acknowledge$/)).toHaveLength(1)
  })
})

describe('foco al reconocer y al cerrar', () => {
  beforeEach(() => {
    useSessionStore.getState().setAccessToken(jwtDePrueba(['RECONOCER_ALERTAS']))
  })

  it('reconocer en la tarjeta avisa y lleva el foco a la siguiente alerta', async () => {
    alertasDelVehiculo = [alertaDeVehiculo('a1'), alertaDeVehiculo('a2', { type: 'NO_SIGNAL' })]
    await pantalla(rutaEnMapa(A, 'a1'))
    const boton = await screen.findByRole('button', {
      name: 'Reconocer Parada prolongada de PBA-0091',
    })

    alertasDelVehiculo = [
      alertaDeVehiculo('a1', { status: 'ACKNOWLEDGED' }),
      alertaDeVehiculo('a2', { type: 'NO_SIGNAL' }),
    ]
    act(() => boton.focus())
    fireEvent.click(boton)

    expect(await screen.findByText('Alerta reconocida')).toBeInTheDocument()
    await waitFor(() =>
      expect(within(tarjeta()!).getByRole('button', { name: /Dejó de enviar/ })).toHaveFocus(),
    )
  })

  it('sin otra alerta, el foco va al título del bloque', async () => {
    alertasDelVehiculo = [alertaDeVehiculo('a1')]
    await pantalla(rutaEnMapa(A, 'a1'))
    const boton = await screen.findByRole('button', { name: /^Reconocer Parada/ })

    alertasDelVehiculo = [alertaDeVehiculo('a1', { status: 'ACKNOWLEDGED' })]
    act(() => boton.focus())
    fireEvent.click(boton)

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Parada prolongada' })).toHaveFocus(),
    )
  })

  it('al cerrar, si lo que la abrió ya no está, el foco va a la lista', async () => {
    await pantalla()
    act(() => fila('PBA-0091').focus())
    fireEvent.click(fila('PBA-0091'))
    fireEvent.change(screen.getByLabelText('Buscar placa'), { target: { value: 'pbb' } })
    fireEvent.click(within(tarjeta()!).getByRole('button', { name: 'Cerrar' }))

    expect(screen.getByRole('list', { name: 'Vehículos' })).toHaveFocus()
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

describe('alertas operativas', () => {
  const exceso = {
    ...alertaDeVehiculo('x1', {
      type: 'SPEEDING',
      severity: 'HIGH',
      measuredValue: 78,
      thresholdValue: 50,
      zoneName: 'Quito Norte',
      triggeredAt: new Date(Date.now() - 4 * 60_000).toISOString(),
    }),
    vehicleId: A,
  }
  const panel = () => within(screen.getByRole('region', { name: 'Alertas operativas' }))

  beforeEach(() => {
    alertasDeLaTorre = [exceso]
    alertasDelVehiculo = [exceso]
  })

  it('lo que ya estaba al abrir la torre no se anima', async () => {
    await pantalla()
    await panel().findByRole('button', { name: /^PBA-0091/ })
    expect(document.querySelector('.op__fila--resaltada, .op__fila--entra')).toBeNull()
  })

  it('pulsar una ubica el vehículo y despliega esa alerta en su tarjeta', async () => {
    await pantalla()
    expect(pedidas(/\/alerts\?page=0&size=200$/)).toHaveLength(1)
    const alerta = await panel().findByRole('button', { name: /^PBA-0091/ })
    expect(alerta).toHaveTextContent('78 km/h en zona de 50 · Quito Norte · hace 4 min')

    fireEvent.click(alerta)

    expect(mapaFalso.flyTo).toHaveBeenCalledTimes(1)
    expect(alerta).toHaveAttribute('aria-current', 'true')
    expect(tarjeta()).toHaveAccessibleName('Vehículo PBA-0091')
    const foco = within(within(tarjeta()!).getByRole('region', { name: 'Alerta seleccionada' }))
    expect(foco.getByText('Exceso de velocidad')).toBeInTheDocument()
    expect(foco.getByText(/hace 4 min/)).toBeInTheDocument()
    expect(await foco.findByText('Ana Pérez')).toBeInTheDocument()
    // Sin permiso no se ofrece reconocer, y la desplegada no se repite en la lista.
    expect(foco.queryByRole('button', { name: /^Reconocer/ })).not.toBeInTheDocument()
    expect(await within(tarjeta()!).findByText('No hay más.')).toBeInTheDocument()
  })

  it('se pliega para dar ancho al mapa y el navegador lo recuerda', async () => {
    await pantalla()
    await panel().findByRole('button', { name: /^PBA-0091/ })
    const plegar = panel().getByRole('button', { name: 'Ocultar alertas' })
    act(() => plegar.focus())
    fireEvent.click(plegar)

    const mostrar = panel().getByRole('button', { name: 'Mostrar alertas' })
    expect(mostrar).toHaveAttribute('aria-expanded', 'false')
    expect(mostrar).toHaveFocus()
    expect(panel().queryByRole('button', { name: /^PBA-0091/ })).not.toBeInTheDocument()
    expect(panel().getByText('sin reconocer').parentElement).toHaveTextContent('1 sin reconocer')
    expect(document.querySelector('.torre__cuerpo')).toHaveClass('torre__cuerpo--ancho')

    cleanup()
    await pantalla()
    fireEvent.click(panel().getByRole('button', { name: 'Mostrar alertas' }))
    expect(await panel().findByRole('button', { name: /^PBA-0091/ })).toBeInTheDocument()
  })

  const indicador = () =>
    within(screen.getByRole('region', { name: 'Indicadores' })).getByText('Alertas sin reconocer')
      .nextElementSibling

  it('el indicador muestra los totales reales, no los de lo cargado', async () => {
    totales = { openAlerts: 636, unacknowledgedAlerts: 410 }
    totalDeAlertas = 636
    await pantalla()

    await waitFor(() => expect(indicador()).toHaveTextContent('410 de 636 abiertas'))
    expect(indicador()).not.toHaveTextContent('entre las más recientes')
    expect(pedidas(/\/alerts\/inbox\?page=0&size=1$/)).toHaveLength(1)
  })

  it('si los totales fallan usa lo cargado', async () => {
    await pantalla()
    await waitFor(() => expect(indicador()).toHaveTextContent('1 de 1 abiertas'))
  })

  it.each([
    [1, 'Además hay 1 alerta de un vehículo sin posición en el mapa: revísala en'],
    [2, 'Además hay 2 alertas de vehículos sin posición en el mapa: revísalas en'],
  ])('avisa de %i sin posición', async (cuantas, texto) => {
    alertasDeLaTorre = Array.from({ length: cuantas }, (_, i) => ({
      ...exceso,
      id: `s${i}`,
      vehicleId: `sin-${i}`,
    }))
    await pantalla()
    expect(await panel().findByText((t) => t.startsWith(texto))).toBeInTheDocument()
  })

  it('avisa cuando no alcanza a revisar todas', async () => {
    totalDeAlertas = 636
    await pantalla()
    expect(await panel().findByText(/las 1 alertas abiertas más recientes/)).toBeInTheDocument()
    expect(screen.getByText('entre las más recientes de 636 abiertas')).toBeInTheDocument()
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

describe('pulsar un círculo', () => {
  afterEach(() => {
    mapaFalso.latLngToContainerPoint = () => ({ x: 200, y: 300 })
  })

  it('no mueve el mapa si la tarjeta cabe a su lado', async () => {
    await pantalla()
    fireEvent.click(circulo(LAT_A))
    expect(mapaFalso.flyTo).not.toHaveBeenCalled()
  })

  it('vuelve a correrlo al fijarlo otra vez después de cerrar', async () => {
    const tamano = mapaFalso.getSize
    mapaFalso.getSize = () => ({ x: 500, y: 600 })
    mapaFalso.latLngToContainerPoint = () => ({ x: 250, y: 300 })
    await pantalla()
    fireEvent.click(circulo(LAT_A))
    fireEvent.keyDown(document.body, { key: 'Escape' })
    fireEvent.click(circulo(LAT_A))
    expect(mapaFalso.flyTo).toHaveBeenCalledTimes(2)
    mapaFalso.getSize = tamano
  })

  it('corre el mapa si no cabe a ningún lado', async () => {
    const tamano = mapaFalso.getSize
    mapaFalso.getSize = () => ({ x: 500, y: 600 })
    mapaFalso.latLngToContainerPoint = () => ({ x: 250, y: 300 })
    await pantalla()
    fireEvent.click(circulo(LAT_A))
    expect(mapaFalso.flyTo).toHaveBeenCalledTimes(1)
    mapaFalso.getSize = tamano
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
    // La hoja cubre la parte baja: el mapa sube el vehículo para que se siga viendo.
    expect(mapaFalso.flyTo).toHaveBeenCalledTimes(1)
  })
})

describe('torre abierta para un vehículo', () => {
  const url = () => screen.getByTestId('url').textContent

  it('acerca el mapa, fija su tarjeta y quita el parámetro', async () => {
    await pantalla(rutaEnMapa(A))
    expect(await screen.findByRole('dialog', { name: 'Vehículo PBA-0091' })).toBeInTheDocument()
    expect(mapaFalso.flyTo).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(url()).toBe('/flota'))
  })

  it.each([
    ['con un id mal escrito', 'no-existe'],
    ['con un id que es una propiedad de objeto', '__proto__'],
    ['de baja', B],
  ])('ignora un vehículo %s y quita el parámetro', async (_, id) => {
    instantanea = [
      vehiculo(A, 'PBA-0091', LAT_A),
      vehiculo(B, 'PBB-0002', LAT_B, { status: 'DECOMMISSIONED' }),
    ]
    await pantalla(rutaEnMapa(id))
    await waitFor(() => expect(url()).toBe('/flota'))
    expect(tarjeta()).not.toBeInTheDocument()
    expect(mapaFalso.flyTo).not.toHaveBeenCalled()
  })
})

describe('ver en el mapa desde la bandeja', () => {
  const SIN = '33333333-3333-3333-3333-333333333333'

  it('despliega explicada la alerta que trae el enlace y limpia la dirección', async () => {
    alertasDelVehiculo = [
      alertaDeVehiculo('a1'),
      alertaDeVehiculo('a2', { type: 'SPEEDING', severity: 'HIGH', measuredValue: 78 }),
    ]
    await pantalla(rutaEnMapa(A, 'a1'))

    const foco = await screen.findByRole('region', { name: 'Alerta seleccionada' })
    expect(within(foco).getByText('Parada prolongada')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('url')).toHaveTextContent(/^\/flota$/))
  })

  it('una alerta que no existe deja la tarjeta sin desplegar', async () => {
    alertasDelVehiculo = [alertaDeVehiculo('a1')]
    await pantalla(rutaEnMapa(A, 'no-existe'))

    expect(
      await within(tarjeta()!).findByRole('button', { name: /Estuvo detenido/ }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Alerta seleccionada' })).not.toBeInTheDocument()
  })

  it('sin posición lo dice, con enlace a la ficha, y se puede cerrar', async () => {
    const atender = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation((url, init) =>
      String(url).includes(`${SIN}/detail`)
        ? Promise.resolve(respuestaJson({ ...detalle(SIN), plate: 'PBA-0031' }))
        : atender(url, init),
    )
    await pantalla(rutaEnMapa(SIN, 'a1'))

    expect(await screen.findByText('PBA-0031 no tiene posición en el mapa.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver su ficha' })).toHaveAttribute(
      'href',
      `/vehiculos/${SIN}`,
    )
    expect(tarjeta()).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar aviso' }))
    expect(screen.queryByText(/no tiene posición/)).not.toBeInTheDocument()
  })

  it('un vehículo que no existe no dice nada', async () => {
    const atender = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation((url, init) =>
      String(url).includes(`${SIN}/detail`)
        ? Promise.resolve(respuestaJson({ detail: 'no existe' }, 404))
        : atender(url, init),
    )
    await pantalla(rutaEnMapa(SIN))

    await waitFor(() => expect(pedidas(DETALLE)).toHaveLength(1))
    expect(screen.queryByText(/no tiene posición/)).not.toBeInTheDocument()
  })
})

describe('volver de la ficha', () => {
  const irALaFicha = async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Ver detalle de PBA-0091' }))
    await screen.findByRole('heading', { name: 'Detalle' })
  }

  async function conBusquedaYFiltro() {
    await pantalla()
    fireEvent.change(screen.getByLabelText('Buscar placa'), { target: { value: 'pba' } })
    fireEvent.click(screen.getByRole('button', { name: 'Activo 2' }))
    // La búsqueda llega a la dirección al dejar de teclear.
    await waitFor(() => expect(screen.getByTestId('url')).toHaveTextContent('q=pba'))
    await irALaFicha()
  }

  it('atrás conserva búsqueda y filtro, que van en la dirección, y devuelve la tarjeta', async () => {
    await conBusquedaYFiltro()
    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }))

    expect(await screen.findByRole('dialog', { name: 'Vehículo PBA-0091' })).toBeInTheDocument()
    expect(screen.getByLabelText('Buscar placa')).toHaveValue('pba')
    expect(screen.getByRole('button', { name: 'Activo 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('url')).toHaveTextContent('estado=ACTIVE')
    expect(screen.getByTestId('url')).not.toHaveTextContent('vehiculo=')
  })

  it('por el menú conserva búsqueda y filtro, sin abrir ninguna tarjeta', async () => {
    await conBusquedaYFiltro()
    fireEvent.click(screen.getByRole('button', { name: 'Menú Torre' }))

    await screen.findByRole('complementary')
    await waitFor(() => expect(screen.getByLabelText('Buscar placa')).toHaveValue('pba'))
    await waitFor(() => expect(pedidas(/\/fleet\/snapshot$/)).toHaveLength(2))
    expect(tarjeta()).toBeNull()
  })
})
