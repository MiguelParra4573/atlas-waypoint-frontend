import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../auth/testing'
import { FlotaPage } from './FlotaPage'
import { useFlotaStore } from './flotaStore'

vi.mock('@microsoft/fetch-event-source', () => ({
  fetchEventSource: vi.fn(() => new Promise(() => undefined)),
}))
vi.mock('./FlotaMapa', () => ({
  FlotaMapa: ({ vehiculos }: { vehiculos: { plate: string }[] }) => (
    <div data-testid="mapa">{vehiculos.length} marcadores</div>
  ),
}))

const A = '11111111-1111-1111-1111-111111111111'
const B = '22222222-2222-2222-2222-222222222222'

function pantalla() {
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
}

describe('FlotaPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation((url) =>
      Promise.resolve(
        String(url).includes('/fleet/snapshot')
          ? respuestaJson([
              { vehicleId: A, ts: 't', lat: 4.7, lon: -74, speedKmh: 5, headingDeg: null },
              { vehicleId: B, ts: 't', lat: 4.6, lon: -74, speedKmh: 0, headingDeg: null },
            ])
          : respuestaJson({
              items: [
                { id: A, plate: 'ABC123', status: 'ACTIVE' },
                { id: B, plate: 'ZZZ999', status: 'IDLE' },
              ],
              page: 0,
              size: 200,
              total: 2,
            }),
      ),
    )
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
    useFlotaStore.getState().reiniciar()
  })

  it('muestra los vehículos del snapshot y filtra por placa', async () => {
    pantalla()
    expect(await screen.findByRole('button', { name: /ABC123/ })).toBeInTheDocument()
    expect(screen.getByTestId('mapa')).toHaveTextContent('2 marcadores')
    fireEvent.change(screen.getByLabelText('Buscar placa'), { target: { value: 'zzz' } })
    expect(screen.queryByRole('button', { name: /ABC123/ })).not.toBeInTheDocument()
    expect(screen.getByTestId('mapa')).toHaveTextContent('1 marcadores')
  })

  it('filtra por estado', async () => {
    pantalla()
    await screen.findByRole('button', { name: /ABC123/ })
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'IDLE' } })
    expect(screen.queryByRole('button', { name: /ABC123/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /ZZZ999/ })).toBeInTheDocument()
  })

  it('el clic en un vehículo navega a su detalle', async () => {
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: /ABC123/ }))
    expect(await screen.findByRole('heading', { name: 'Detalle' })).toBeInTheDocument()
  })

  it('indica el estado de la conexión', async () => {
    pantalla()
    await screen.findByRole('button', { name: /ABC123/ })
    expect(screen.getByRole('status')).toHaveTextContent('Conectando')
    useFlotaStore.getState().setConexion('reconectando')
    expect(await screen.findByText('Reconectando…')).toBeInTheDocument()
  })
})
