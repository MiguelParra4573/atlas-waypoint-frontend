import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../auth/testing'
import { FlotaPage } from './FlotaPage'
import { useFlotaStore } from './flotaStore'
import { REFRESCO_AVISO_MS, type AvisoPicoYPlaca } from './picoYPlacaApi'
import { avisoDe, sinRestriccion } from './testing'

vi.mock('@microsoft/fetch-event-source', () => ({
  fetchEventSource: vi.fn(() => new Promise(() => undefined)),
}))
vi.mock('./FlotaMapa', () => ({ FlotaMapa: () => <div data-testid="mapa" /> }))

const A = '11111111-1111-1111-1111-111111111111'
const B = '22222222-2222-2222-2222-222222222222'

const posicion = (vehicleId: string, plate: string) => ({
  vehicleId,
  ts: new Date().toISOString(),
  lat: -0.18,
  lon: -78.47,
  speedKmh: 5,
  headingDeg: null,
  plate,
  status: 'ACTIVE',
})

/** El aviso de cada fecha; `null` hace fallar esa consulta. */
function servidor(aviso: (fecha: string) => AvisoPicoYPlaca | null) {
  fetchMock.mockImplementation((url) => {
    const ruta = String(url)
    if (ruta.includes('/fleet/pico-y-placa')) {
      const dato = aviso(ruta.split('date=')[1] ?? '')
      return Promise.resolve(
        dato ? respuestaJson(dato) : respuestaJson({ status: 500, detail: 'x' }, 500),
      )
    }
    if (ruta.includes('/fleet/snapshot'))
      return Promise.resolve(respuestaJson([posicion(A, 'ABC-1233'), posicion(B, 'PBA-1001')]))
    return Promise.resolve(respuestaJson({ items: [], page: 0, size: 20, total: 0 }))
  })
}

const conABC = (fecha: string) => avisoDe(fecha, { vehicles: [{ id: A, plate: 'ABC-1233' }] })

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

const consultadas = () =>
  fetchMock.mock.calls
    .map(([u]) => String(u).split('/fleet/pico-y-placa?date=')[1])
    .filter((f) => f !== undefined)

const resumen = async () => within(await screen.findByRole('region', { name: 'Pico y placa' }))
const dia = async (nombre: 'Hoy' | 'Mañana') =>
  (await resumen()).findByRole('group', { name: nombre })

/** El reloj avanza solo (para que las esperas funcionen) y también a saltos. */
function reloj(iso: string) {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(new Date(iso))
}
const avanzar = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

describe('Pico y placa en la torre', () => {
  beforeEach(() => vi.stubGlobal('fetch', fetchMock))
  afterEach(() => {
    // Antes de volver al reloj real: una torre aún montada pediría las fechas de verdad.
    cleanup()
    vi.useRealTimers()
    fetchMock.mockReset()
    vi.unstubAllGlobals()
    useFlotaStore.getState().reiniciar()
  })

  it('resume hoy y mañana en hora de Quito, también al cambiar de año', async () => {
    // Las 02:00 UTC del 1 de enero todavía son 31 de diciembre en Quito.
    reloj('2027-01-01T02:00:00Z')
    servidor((f) => (f === '2026-12-31' ? conABC(f) : sinRestriccion(f, 'HOLIDAY', 'Año Nuevo')))
    pantalla()

    const hoy = within(await dia('Hoy'))
    expect(await hoy.findByText(/Dígitos 3 y 4/)).toBeInTheDocument()
    expect(hoy.getByText('06:00 a 09:30 y 16:00 a 20:00')).toBeInTheDocument()
    expect(within(await dia('Mañana')).getByText('Feriado: Año Nuevo')).toBeInTheDocument()
    expect(consultadas().toSorted()).toEqual(['2026-12-31', '2027-01-01'])
  })

  it('despliega las placas de hoy y enlaza a cada vehículo', async () => {
    reloj('2026-12-29T15:00:00Z')
    servidor(conABC)
    pantalla()
    const hoy = within(await dia('Hoy'))
    const ver = await hoy.findByRole('button', { name: '1 vehículo con pico y placa hoy' })

    expect(ver).toHaveAttribute('aria-expanded', 'false')
    expect(hoy.queryByRole('link')).not.toBeInTheDocument()
    fireEvent.click(ver)
    expect(ver).toHaveAttribute('aria-expanded', 'true')
    const placas = hoy.getByRole('list', { name: 'Placas con pico y placa hoy' })
    fireEvent.click(within(placas).getByRole('link', { name: 'ABC-1233' }))
    expect(await screen.findByRole('heading', { name: 'Detalle' })).toBeInTheDocument()
  })

  it('marca en la lista solo a quien tiene restricción hoy, con texto', async () => {
    reloj('2026-12-29T15:00:00Z')
    servidor((f) =>
      avisoDe(f, {
        vehicles: [
          f === '2026-12-29' ? { id: A, plate: 'ABC-1233' } : { id: B, plate: 'PBA-1001' },
        ],
      }),
    )
    pantalla()

    const marcado = await screen.findByRole('button', { name: /^ABC-1233.*Pico y placa hoy/ })
    expect(within(marcado).getByText('Pico y placa hoy')).toBeInTheDocument()
    // El de mañana no se marca.
    expect(screen.getByRole('button', { name: /^PBA-1001/ })).not.toHaveTextContent('Pico y placa')
    expect(consultadas()).toHaveLength(2)
  })

  it('en fin de semana y suspensión dice el motivo', async () => {
    reloj('2026-12-26T15:00:00Z')
    servidor((f) =>
      f === '2026-12-26'
        ? sinRestriccion(f, 'WEEKEND_OR_FREE_DAY')
        : sinRestriccion(f, 'SUSPENSION', 'Paro de transporte'),
    )
    pantalla()

    expect(await within(await dia('Hoy')).findByText('Sin restricción hoy')).toBeInTheDocument()
    expect(
      within(await dia('Mañana')).getByText('Suspensión: Paro de transporte'),
    ).toBeInTheDocument()
  })

  it('sin vehículos restringidos no ofrece desplegar', async () => {
    reloj('2026-12-29T15:00:00Z')
    servidor((f) => avisoDe(f))
    pantalla()

    expect(await within(await dia('Hoy')).findByText('Ningún vehículo')).toBeInTheDocument()
    expect(within(await dia('Hoy')).queryByRole('button')).not.toBeInTheDocument()
  })

  it('con la regla apagada no ocupa sitio', async () => {
    servidor((f) => sinRestriccion(f, 'DISABLED'))
    pantalla()
    await screen.findByRole('button', { name: /^ABC-1233/ })
    await vi.waitFor(() => expect(consultadas()).toHaveLength(2))

    expect(screen.queryByRole('region', { name: 'Pico y placa' })).not.toBeInTheDocument()
  })

  it('si la consulta falla lo dice y la torre sigue funcionando', async () => {
    servidor(() => null)
    pantalla()

    expect(await within(await dia('Hoy')).findByText('No se pudo consultar')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Buscar placa'), { target: { value: 'pba' } })
    expect(screen.getByRole('button', { name: /^PBA-1001/ })).toBeInTheDocument()
    expect(screen.getByTestId('mapa')).toBeInTheDocument()
  })

  it('al pasar la medianoche cambia de día solo', async () => {
    reloj('2026-12-29T04:59:50Z')
    servidor((f) => avisoDe(f, { digits: f === '2026-12-29' ? [3, 4] : [1, 2] }))
    pantalla()
    expect(await within(await dia('Hoy')).findByText(/Dígitos 1 y 2/)).toBeInTheDocument()

    await avanzar(30_000)

    expect(await within(await dia('Hoy')).findByText(/Dígitos 3 y 4/)).toBeInTheDocument()
    expect(consultadas()).toContain('2026-12-30')
  })

  it('se refresca cada cinco minutos', async () => {
    reloj('2026-12-29T15:00:00Z')
    servidor(conABC)
    pantalla()
    await dia('Hoy')
    await vi.waitFor(() => expect(consultadas()).toHaveLength(2))

    await avanzar(REFRESCO_AVISO_MS)

    await vi.waitFor(() => expect(consultadas()).toHaveLength(4))
  })
})
