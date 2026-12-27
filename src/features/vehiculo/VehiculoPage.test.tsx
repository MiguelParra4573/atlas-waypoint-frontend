import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../auth/testing'
import { VehiculoPage } from './VehiculoPage'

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
  expect(screen.getByText('55 km/h')).toBeInTheDocument()
  expect(await screen.findByTestId('polilinea')).toBeInTheDocument()
  expect(screen.getByTestId('ultimo')).toBeInTheDocument()
  expect(await screen.findByText('Exceso de velocidad')).toBeInTheDocument()
  expect(screen.getByText('Alta')).toBeInTheDocument()
  expect(screen.getByText('Sin reconocer')).toBeInTheDocument()
  expect(screen.getByText('En tránsito')).toBeInTheDocument()
  expect(screen.getAllByText('Activo')).toHaveLength(2)
  expect(screen.getByText('E')).toBeInTheDocument()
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
