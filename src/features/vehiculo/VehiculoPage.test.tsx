import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'

import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../auth/testing'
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
  expect(await screen.findByText('Exceso de velocidad')).toBeInTheDocument()
  expect(screen.getByText('Alta')).toBeInTheDocument()
  expect(screen.getByText('Sin reconocer')).toBeInTheDocument()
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
  expect(screen.getByText('Exceso de velocidad')).toBeInTheDocument()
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
  await screen.findByText('Sin telemetría en el rango.')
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
  expect(await screen.findByText('Sin alertas.')).toBeInTheDocument()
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
  expect(await screen.findByText(/Recorrido simplificado/)).toHaveTextContent(`de 5000 puntos`)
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

it('sin telemetría lo dice y no ofrece el mapa', async () => {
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
  expect(screen.getByText('Sin telemetría')).toBeInTheDocument()
  expect(screen.getByText('Sin conductor asignado')).toBeInTheDocument()
  expect(screen.getByText('Sin entrega en curso')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: /sin datos/ })).toBeInTheDocument()
  expect(enlaceMapa()).not.toBeInTheDocument()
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

it('tras un error se puede reintentar', async () => {
  fetchMock.mockImplementation(() => Promise.resolve(respuestaJson({ detail: 'se cayó' }, 500)))
  montar()
  await screen.findByText('se cayó')
  expect(screen.getByRole('link', { name: 'Volver a la torre' })).toHaveAttribute('href', '/flota')
  servidor()
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
  expect(await placa()).toBeInTheDocument()
})
