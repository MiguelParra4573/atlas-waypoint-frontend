import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useSessionStore } from '../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../auth/testing'
import { useSeleccionStore } from '../flota/seleccionStore'
import { REFRESCO_FICHA_MS, VehiculoPage } from './VehiculoPage'

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mapa">{children}</div>
  ),
  TileLayer: () => null,
  Polyline: () => <div data-testid="polilinea" />,
  CircleMarker: () => <div data-testid="ultimo" />,
}))

const detalle = {
  id: 'v1',
  plate: 'ABC123',
  type: 'CAMION',
  capacityKg: 1000,
  status: 'ACTIVE',
  lastPositionAt: '2026-12-21T10:00:00Z',
  lat: -0.18,
  lon: -78.47,
  speedKmh: 55,
  headingDeg: 90,
  deliveryId: 'e1',
  deliveryStatus: 'IN_TRANSIT',
  driverId: 'd1',
  driverName: 'Ana Pérez',
}
const track = {
  from: 'a',
  to: 'b',
  points: [
    { ts: 't1', lat: -0.18, lon: -78.47, speedKmh: 50, stopped: false },
    { ts: 't2', lat: -0.17, lon: -78.48, speedKmh: 0, stopped: true },
  ],
}
const alertas = [
  {
    id: 'a1',
    type: 'SPEEDING',
    severity: 'HIGH',
    status: 'ACTIVE',
    triggeredAt: '2026-12-21T09:00:00Z',
    resolvedAt: null,
  },
]

function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/vehiculos/v1']}>
        <Routes>
          <Route path="/vehiculos/:id" element={<VehiculoPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function urls() {
  return fetchMock.mock.calls.map(([u]) => String(u))
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.useRealTimers()
  useSessionStore.getState().clear()
  localStorage.clear()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

it('muestra cabecera, recorrido y alertas', async () => {
  fetchMock.mockImplementation((u) => {
    const url = String(u)
    if (url.includes('/detail')) return Promise.resolve(respuestaJson(detalle))
    if (url.includes('/track')) return Promise.resolve(respuestaJson(track))
    return Promise.resolve(respuestaJson(alertas))
  })
  montar()
  expect(await screen.findByRole('heading', { name: 'ABC123' })).toBeInTheDocument()
  expect(screen.getByText('Ana Pérez')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: /55 kilómetros por hora/ })).toBeInTheDocument()
  expect(await screen.findByTestId('polilinea')).toBeInTheDocument()
  expect(screen.getByTestId('ultimo')).toBeInTheDocument()
  const abiertas = within(screen.getByRole('region', { name: 'Alertas abiertas' }))
  expect(await abiertas.findByText('Exceso de velocidad')).toBeInTheDocument()
  expect(abiertas.getByText('Alta')).toBeInTheDocument()
  expect(abiertas.getByText('Superó el límite de velocidad')).toBeInTheDocument()
  expect(screen.getByText('En tránsito')).toBeInTheDocument()
  expect(screen.getByText('Activo')).toBeInTheDocument()
  expect(screen.getByText('Este')).toBeInTheDocument()
})

it('muestra el nombre de la regla en cada alerta, y las antiguas sin él', async () => {
  const zona = (id: string, ruleName: string) => ({
    ...alertas[0],
    id,
    type: 'ZONE_ENTRY',
    ruleId: `r-${id}`,
    ruleName,
  })
  fetchMock.mockImplementation((u) => {
    const url = String(u)
    if (url.includes('/detail')) return Promise.resolve(respuestaJson(detalle))
    if (url.includes('/track')) return Promise.resolve(respuestaJson(track))
    return Promise.resolve(respuestaJson([zona('z1', 'Puerto'), zona('z2', 'Bodega'), ...alertas]))
  })
  montar()
  expect(await screen.findByText('Entrada a una zona · Puerto')).toBeInTheDocument()
  expect(screen.getByText('Entrada a una zona · Bodega')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Exceso de velocidad' })).toBeInTheDocument()
})

it('404 muestra vehículo no encontrado', async () => {
  fetchMock.mockImplementation(() => Promise.resolve(respuestaJson({ detail: 'no existe' }, 404)))
  montar()
  expect(await screen.findByText('Vehículo no encontrado')).toBeInTheDocument()
})

it('error genérico muestra el detail', async () => {
  fetchMock.mockImplementation(() => Promise.resolve(respuestaJson({ detail: 'se cayó' }, 500)))
  montar()
  expect(await screen.findByText('se cayó')).toBeInTheDocument()
})

it('cambiar el rango pide /track con otros parámetros', async () => {
  fetchMock.mockImplementation((u) => {
    const url = String(u)
    if (url.includes('/detail')) return Promise.resolve(respuestaJson(detalle))
    if (url.includes('/track')) return Promise.resolve(respuestaJson({ ...track, points: [] }))
    return Promise.resolve(respuestaJson([]))
  })
  montar()
  await screen.findByText('No hay posiciones en este periodo.')
  const antes = urls().filter((u) => u.includes('/track'))
  expect(antes).toHaveLength(1)
  fireEvent.change(screen.getByLabelText(/Rango/), { target: { value: '24' } })
  await waitFor(() => expect(urls().filter((u) => u.includes('/track'))).toHaveLength(2))
  const [a, b] = urls()
    .filter((u) => u.includes('/track'))
    .map((u) => new URL(u).searchParams)
  const horas = (p: URLSearchParams) =>
    (new Date(p.get('to')!).getTime() - new Date(p.get('from')!).getTime()) / 3_600_000
  expect(horas(a!)).toBe(2)
  expect(horas(b!)).toBe(24)
  expect(await screen.findByText('No hay nada pendiente en este vehículo.')).toBeInTheDocument()
  expect(screen.getByText('Este vehículo no ha tenido alertas.')).toBeInTheDocument()
})

it('si el recorrido viene truncado avisa y el selector no pasa de 24 h', async () => {
  fetchMock.mockImplementation((u) => {
    const url = String(u)
    if (url.includes('/detail')) return Promise.resolve(respuestaJson(detalle))
    if (url.includes('/track'))
      return Promise.resolve(respuestaJson({ ...track, truncated: true, originalPoints: 5000 }))
    return Promise.resolve(respuestaJson(alertas))
  })
  montar()
  expect(await screen.findByText(/recorrido resumido/)).toBeInTheDocument()
  expect(screen.queryByText(/5000/)).not.toBeInTheDocument()
  const horas = screen
    .getAllByRole('option')
    .map((o) => Number((o as HTMLOptionElement).value))
    .filter((h) => h > 0)
  expect(Math.max(...horas)).toBeLessThanOrEqual(24)
})

function servidor(cambios: object = {}) {
  fetchMock.mockImplementation((u) => {
    const url = String(u)
    if (url.includes('/detail')) return Promise.resolve(respuestaJson({ ...detalle, ...cambios }))
    if (url.includes('/track')) return Promise.resolve(respuestaJson(track))
    return Promise.resolve(respuestaJson([]))
  })
}
const placa = () => screen.findByRole('heading', { level: 1, name: 'ABC123' })
const enlaceMapa = () => screen.queryByRole('link', { name: 'Ver en el mapa' })

it('la cabecera dice tipo, conductor, entrega, señal y carga, sin coordenadas', async () => {
  servidor({ typeName: 'Camión mediano', lastPositionAt: new Date().toISOString() })
  montar()
  await placa()
  for (const texto of ['Camión mediano', 'Ana Pérez', 'En tránsito', 'hace 0 s', '1000 kg']) {
    expect(screen.getByText(texto)).toBeInTheDocument()
  }
  expect(screen.queryByText(/-78\.47/)).not.toBeInTheDocument()
  expect(screen.getByRole('img', { name: /^Velocidad: 55/ })).toBeInTheDocument()
  expect(enlaceMapa()).toHaveAttribute('href', '/flota?vehiculo=v1')
})

it('avisa cuando la última señal es vieja', async () => {
  servidor()
  montar()
  await placa()
  expect(screen.getByText(/· sin señal$/)).toBeInTheDocument()
  expect(screen.getByRole('img', { name: /^Sin señal/ })).toBeInTheDocument()
})

it('sin posiciones lo dice y no ofrece el mapa', async () => {
  servidor({
    lat: null,
    lon: null,
    lastPositionAt: null,
    speedKmh: null,
    headingDeg: null,
    driverName: null,
    deliveryId: null,
  })
  montar()
  await placa()
  expect(screen.getByText('Sin posiciones')).toBeInTheDocument()
  expect(screen.getByText('Sin conductor asignado')).toBeInTheDocument()
  expect(screen.getByText('Sin entrega en curso')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: /sin datos/ })).toBeInTheDocument()
  expect(enlaceMapa()).not.toBeInTheDocument()
})

it('una entrega no entregada ya no está en curso', async () => {
  servidor({ deliveryId: 'd1', deliveryStatus: 'NOT_DELIVERED' })
  montar()
  await placa()
  expect(screen.getByText('Sin entrega en curso')).toBeInTheDocument()
})

const volver = () => screen.getByRole('link', { name: 'Torre de control' })

it('«Volver» devuelve a la torre con la tarjeta del vehículo y lo deja anotado', async () => {
  servidor()
  montar()
  await placa()
  expect(volver()).toHaveAttribute('href', '/flota?vehiculo=v1')
  expect(useSeleccionStore.getState().visto).toBe('v1')
})

it('sin posición, «Volver» lleva a la torre sin más', async () => {
  servidor({ lat: null, lon: null })
  montar()
  await placa()
  expect(volver()).toHaveAttribute('href', '/flota')
})

it('un vehículo de baja no ofrece el mapa', async () => {
  servidor({ status: 'DECOMMISSIONED' })
  montar()
  await placa()
  expect(enlaceMapa()).not.toBeInTheDocument()
})

it('refresca la velocidad sola, y si el refresco falla deja los últimos datos', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  servidor()
  montar()
  await placa()
  servidor({ speedKmh: 80 })
  await act(() => vi.advanceTimersByTimeAsync(REFRESCO_FICHA_MS))
  expect(await screen.findByRole('img', { name: /80 kilómetros/ })).toBeInTheDocument()
  fetchMock.mockImplementation(() => Promise.resolve(respuestaJson({ detail: 'se cayó' }, 500)))
  await act(() => vi.advanceTimersByTimeAsync(REFRESCO_FICHA_MS))
  expect(await screen.findByText(/No se pudo actualizar/)).toBeInTheDocument()
  expect(screen.getByRole('img', { name: /80 kilómetros/ })).toBeInTheDocument()
})

it('si falla el refresco de las alertas avisa sin borrarlas y deja reintentar', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  conAlertas([alerta('a', { status: 'ACTIVE' })])
  montar()
  await screen.findByText('1 abierta')

  const atender = fetchMock.getMockImplementation()!
  fetchMock.mockImplementation((u, init) =>
    String(u).endsWith('/alerts')
      ? Promise.resolve(respuestaJson({ detail: 'se cayó' }, 500))
      : atender(u, init),
  )
  await act(() => vi.advanceTimersByTimeAsync(60_000))

  expect(await screen.findByText(/No se pudieron actualizar las alertas/)).toBeInTheDocument()
  expect(screen.getByText('1 abierta')).toBeInTheDocument()

  fetchMock.mockImplementation(atender)
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
  await waitFor(() =>
    expect(screen.queryByText(/No se pudieron actualizar las alertas/)).not.toBeInTheDocument(),
  )
})

it('tras un error se puede reintentar', async () => {
  fetchMock.mockImplementation(() => Promise.resolve(respuestaJson({ detail: 'se cayó' }, 500)))
  montar()
  await screen.findByText('se cayó')
  expect(screen.getByRole('link', { name: 'Volver a la torre' })).toHaveAttribute('href', '/flota')
  servidor()
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
  expect(await placa()).toBeInTheDocument()
})

const hace = (minutos: number) => new Date(Date.now() - minutos * 60_000).toISOString()
const DIA = 24 * 60

const alerta = (id: string, cambios: object = {}) => ({
  id,
  type: 'SPEEDING',
  severity: 'MEDIUM',
  status: 'RESOLVED',
  triggeredAt: hace(60),
  resolvedAt: hace(48),
  ...cambios,
})

function conAlertas(lista: object[]) {
  fetchMock.mockImplementation((u) => {
    const url = String(u)
    if (url.includes('/acknowledge')) return Promise.resolve(respuestaJson({}))
    if (url.includes('/detail')) return Promise.resolve(respuestaJson(detalle))
    if (url.includes('/track')) return Promise.resolve(respuestaJson(track))
    return Promise.resolve(respuestaJson(lista))
  })
}

const region = (nombre: string) => within(screen.getByRole('region', { name: nombre }))

it('las abiertas van por gravedad y se reconocen', async () => {
  useSessionStore.getState().setAccessToken(jwtDePrueba(['RECONOCER_ALERTAS']))
  conAlertas([
    alerta('leve', { status: 'ACKNOWLEDGED', severity: 'LOW', type: 'LONG_STOP' }),
    alerta('grave', { status: 'ACTIVE', severity: 'HIGH', measuredValue: 90 }),
  ])
  montar()
  const lista = within(await screen.findByRole('list', { name: 'Lista de alertas abiertas' }))
  const [primera, segunda] = lista.getAllByRole('listitem')
  expect(primera).toHaveTextContent('90 km/h')
  expect(segunda).toHaveTextContent('Reconocida')
  expect(screen.getByText('2 abiertas')).toBeInTheDocument()
  expect(lista.getAllByRole('button', { name: /^Reconocer/ })).toHaveLength(1)
  fireEvent.click(lista.getByRole('button', { name: 'Reconocer Exceso de velocidad de ABC123' }))
  await waitFor(() =>
    expect(urls().some((u) => u.endsWith('/alerts/grave/acknowledge'))).toBe(true),
  )
  // Al reconocerla se vuelven a pedir las del vehículo.
  await waitFor(() => expect(urls().filter((u) => u.endsWith('/alerts'))).toHaveLength(2))
})

it('tras reconocer avisa y lleva el foco a la siguiente alerta, y al final al título', async () => {
  useSessionStore.getState().setAccessToken(jwtDePrueba(['RECONOCER_ALERTAS']))
  const grave = alerta('grave', { status: 'ACTIVE', severity: 'HIGH' })
  const leve = alerta('leve', { status: 'ACTIVE', severity: 'LOW', type: 'LONG_STOP' })
  conAlertas([grave, leve])
  montar()
  const pulsar = async (nombre: RegExp) => {
    const boton = await screen.findByRole('button', { name: nombre })
    act(() => boton.focus())
    fireEvent.click(boton)
  }

  conAlertas([{ ...grave, status: 'ACKNOWLEDGED' }, leve])
  await pulsar(/^Reconocer Exceso/)
  expect(await screen.findByText('Alerta reconocida')).toBeInTheDocument()
  const abiertas = within(screen.getByRole('list', { name: 'Lista de alertas abiertas' }))
  await waitFor(() => expect(abiertas.getAllByRole('listitem')[1]).toHaveFocus())

  conAlertas([
    { ...grave, status: 'ACKNOWLEDGED' },
    { ...leve, status: 'ACKNOWLEDGED' },
  ])
  await pulsar(/^Reconocer Parada/)
  await waitFor(() =>
    expect(screen.getByRole('heading', { name: 'Alertas abiertas' })).toHaveFocus(),
  )
})

it('sin permiso no ofrece reconocer', async () => {
  conAlertas([alerta('a', { status: 'ACTIVE' })])
  montar()
  await screen.findByText('1 abierta')
  expect(screen.queryByRole('button', { name: /^Reconocer/ })).not.toBeInTheDocument()
})

it('resume los últimos 7 días por tipo', async () => {
  conAlertas([
    alerta('1'),
    alerta('2', { triggeredAt: hace(3 * DIA) }),
    alerta('3', { type: 'LONG_STOP', status: 'ACTIVE' }),
    alerta('viejo', { type: 'NO_SIGNAL', triggeredAt: hace(8 * DIA) }),
  ])
  montar()
  const tabla = within(await screen.findByRole('table'))
  const filas = tabla.getAllByRole('row').slice(1)
  expect(filas).toHaveLength(2)
  expect(filas[0]).toHaveTextContent(/^Exceso de velocidad2/)
  expect(filas[1]).toHaveTextContent(/^Parada prolongada1/)
})

it('dice cuando la semana está vacía pero hay historial anterior', async () => {
  conAlertas([alerta('viejo', { triggeredAt: hace(30 * DIA), resolvedAt: hace(30 * DIA - 5) })])
  montar()
  expect(await screen.findByText('Sin alertas en los últimos 7 días.')).toBeInTheDocument()
  expect(region('Historial de alertas').getByText(/Hay historial anterior/)).toBeInTheDocument()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
  expect(screen.getByText('Ver alertas resueltas (1)')).toBeInTheDocument()
})

it('las resueltas vienen contraídas y paginadas, con su duración', async () => {
  conAlertas(
    Array.from({ length: 23 }, (_, i) =>
      alerta(`r${i}`, {
        triggeredAt: hace(100 + i * 100),
        resolvedAt: hace(100 + i * 100 - 75),
        measuredValue: 60 + i,
      }),
    ),
  )
  montar()
  const titulo = await screen.findByText('Ver alertas resueltas (23)')
  const historial = region('Historial de alertas')
  expect(historial.getByText(/60 km\/h/)).not.toBeVisible()
  fireEvent.click(titulo)
  expect(historial.getByText(/60 km\/h/)).toBeVisible()
  expect(historial.getAllByRole('listitem')).toHaveLength(10)
  expect(historial.getAllByText(/duró 1 h 15 min/)).toHaveLength(10)
  fireEvent.click(historial.getByRole('button', { name: 'Última página' }))
  expect(historial.getAllByRole('listitem')).toHaveLength(3)
  expect(historial.getByText(/82 km\/h/)).toBeInTheDocument()
})

it('si las alertas fallan lo dice y permite reintentar', async () => {
  fetchMock.mockImplementation((u) => {
    const url = String(u)
    if (url.includes('/detail')) return Promise.resolve(respuestaJson(detalle))
    if (url.includes('/track')) return Promise.resolve(respuestaJson(track))
    return Promise.resolve(respuestaJson({ detail: 'x' }, 500))
  })
  montar()
  expect(await screen.findByText('No pudimos cargar las alertas.')).toBeInTheDocument()
  conAlertas([])
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
  expect(await screen.findByText('No hay nada pendiente en este vehículo.')).toBeInTheDocument()
})
