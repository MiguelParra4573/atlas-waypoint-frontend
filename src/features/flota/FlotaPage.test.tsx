import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../auth/testing'
import { FlotaPage } from './FlotaPage'
import { useFlotaStore } from './flotaStore'
import { useSeleccionStore } from './seleccionStore'

vi.mock('@microsoft/fetch-event-source', () => ({
  fetchEventSource: vi.fn(() => new Promise(() => undefined)),
}))
vi.mock('./FlotaMapa', () => ({
  FlotaMapa: ({ vehiculos, zonas }: { vehiculos: unknown[]; zonas: { name: string }[] }) => (
    <>
      <div data-testid="mapa">{vehiculos.length} marcadores</div>
      <div data-testid="zonas">{zonas.map((z) => z.name).join()}</div>
    </>
  ),
}))

/** Cuántas veces se pintó el panel de alertas: su lista se rehace en cada pintada. */
const panelPintado = vi.hoisted(() => ({ veces: 0 }))
vi.mock('../alertas/useAlertasEnPanel', async (importar) => {
  const real = await importar<typeof import('../alertas/useAlertasEnPanel')>()
  const contado: typeof real.useAlertasEnPanel = (pendientes, opciones) => {
    panelPintado.veces += 1
    return real.useAlertasEnPanel(pendientes, opciones)
  }
  return { ...real, useAlertasEnPanel: contado }
})

const A = '11111111-1111-1111-1111-111111111111'
const B = '22222222-2222-2222-2222-222222222222'

function pantalla(ruta = '/flota') {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[ruta]}>
        <Routes>
          <Route path="/flota" element={<FlotaPage />} />
          <Route path="/vehiculos/:id" element={<h1>Detalle</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

/** Las filas de Flota: el panel de alertas tiene botones que empiezan por la misma placa. */
const lista = () => within(screen.getByRole('complementary'))
const cargada = () => screen.findByRole('complementary')

describe('FlotaPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    // Pantalla grande: la leyenda del mapa empieza abierta.
    vi.stubGlobal('matchMedia', undefined)
    fetchMock.mockImplementation((url) =>
      Promise.resolve(
        String(url).includes('/alerts?')
          ? respuestaJson({
              items: [
                {
                  id: 'al1',
                  vehicleId: A,
                  deliveryId: null,
                  type: 'LONG_STOP',
                  severity: 'MEDIUM',
                  status: 'ACTIVE',
                  triggeredAt: '2026-12-21T10:00:00Z',
                  lastSeenAt: null,
                  acknowledgedBy: null,
                  acknowledgedAt: null,
                  resolvedAt: null,
                },
              ],
              page: 0,
              size: 20,
              total: 1,
            })
          : String(url).includes('/fleet/snapshot')
            ? respuestaJson([
                {
                  vehicleId: A,
                  ts: new Date().toISOString(),
                  lat: -0.18,
                  lon: -78.47,
                  speedKmh: 5,
                  headingDeg: null,
                  plate: 'ABC123',
                  status: 'ACTIVE',
                },
                {
                  vehicleId: B,
                  ts: '2020-01-01T00:00:00Z',
                  lat: -0.2,
                  lon: -78.47,
                  speedKmh: 0,
                  headingDeg: null,
                  plate: 'ZZZ999',
                  status: 'IDLE',
                },
              ])
            : respuestaJson({ detail: 'ruta inesperada' }, 404),
      ),
    )
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
    useFlotaStore.getState().reiniciar()
    useSeleccionStore.setState({ filtros: '' })
    useSessionStore.getState().clear()
  })

  it('muestra los vehículos del snapshot y filtra por placa', async () => {
    pantalla()
    expect(
      await within(await cargada()).findByRole('button', { name: /^ABC123/ }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('mapa')).toHaveTextContent('2 marcadores')
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/vehicles'))).toBe(false)
    fireEvent.change(screen.getByLabelText('Buscar placa'), { target: { value: 'zzz' } })
    expect(lista().queryByRole('button', { name: /^ABC123/ })).not.toBeInTheDocument()
    expect(screen.getByTestId('mapa')).toHaveTextContent('1 marcadores')
  })

  it('dibuja las geocercas activas con su leyenda y deja ocultarlas', async () => {
    const zona = { id: 'g1', polygon: [], speedLimitKmh: null, active: true, fleetWide: false }
    const resto = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation((url, init) =>
      String(url).includes('/geofences?')
        ? Promise.resolve(
            respuestaJson({
              items: [
                { ...zona, name: 'La Marín', purpose: 'RISK' },
                { ...zona, id: 'g2', name: 'Vieja', active: false, purpose: 'DEPOT' },
              ],
              page: 0,
              size: 200,
              total: 2,
            }),
          )
        : resto(url, init),
    )
    useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION']))
    pantalla()

    const casilla = await screen.findByRole('checkbox', { name: 'Zonas en el mapa' })
    const leyenda = screen.getByRole('group', { name: 'Leyenda del mapa' })
    expect(screen.getByTestId('zonas')).toHaveTextContent(/^La Marín$/)
    expect(leyenda).toHaveTextContent('Riesgo')
    expect(leyenda).not.toHaveTextContent('Patio o centro')

    fireEvent.click(casilla)
    expect(screen.getByTestId('zonas')).toHaveTextContent(/^$/)
    expect(leyenda).not.toHaveTextContent('Riesgo')
  })

  it('filtra por estado', async () => {
    pantalla()
    await within(await cargada()).findByRole('button', { name: /^ABC123/ })
    fireEvent.click(screen.getByRole('button', { name: 'Disponible 1' }))
    await waitFor(() =>
      expect(lista().queryByRole('button', { name: /^ABC123/ })).not.toBeInTheDocument(),
    )
    expect(lista().getByRole('button', { name: /^ZZZ999/ })).toBeInTheDocument()
  })

  it('el estado se elige en un solo sitio y nada queda escondido en «Más filtros»', async () => {
    pantalla()
    await within(await cargada()).findByRole('button', { name: /^ABC123/ })
    expect(screen.queryByLabelText('Estado')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /filtros$/i })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Disponible 1' }))
    // Lo puesto se ve en su propio botón: no se repite como etiqueta.
    expect(await screen.findByRole('button', { name: 'Limpiar todo' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Quitar filtro/ })).not.toBeInTheDocument()
  })

  it('«Sin señal» deja solo los que no la tienen, en la lista y en el mapa', async () => {
    pantalla()
    await within(await cargada()).findByRole('button', { name: /^ABC123/ })
    fireEvent.click(screen.getByRole('button', { name: 'Sin señal 1' }))

    await waitFor(() => expect(screen.getByTestId('mapa')).toHaveTextContent('1 marcadores'))
    expect(lista().getByRole('button', { name: /^ZZZ999/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Activo 1' })).toBeInTheDocument()
  })

  it('los totales son solo de estados reales y «?estado=TODOS» no filtra nada', async () => {
    pantalla('/flota?estado=TODOS')
    await within(await cargada()).findByRole('button', { name: /^ABC123/ })
    expect(lista().getByRole('button', { name: /^ZZZ999/ })).toBeInTheDocument()
    const totales = within(screen.getByRole('list', { name: 'Vehículos por estado' }))
    expect(totales.getAllByRole('button')).toHaveLength(4)
    expect(totales.queryByRole('button', { name: /^Todos/ })).not.toBeInTheDocument()
  })

  it('mientras se teclea una placa que no existe no dice que la flota está sin posición', async () => {
    pantalla()
    await within(await cargada()).findByRole('button', { name: /^ABC123/ })
    fireEvent.change(screen.getByLabelText('Buscar placa'), { target: { value: 'qqq' } })
    expect(lista().getByText('Ningún vehículo coincide')).toBeInTheDocument()
    expect(lista().queryByText('No hay vehículos con posición.')).not.toBeInTheDocument()
  })

  it('salir nada más escribir no pierde la placa buscada', async () => {
    pantalla()
    await within(await cargada()).findByRole('button', { name: /^ABC123/ })
    fireEvent.change(screen.getByLabelText('Buscar placa'), { target: { value: 'abc' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ver detalle de ABC123' }))
    cleanup()

    pantalla()
    await within(await cargada()).findByRole('button', { name: /^ABC123/ })
    expect(screen.getByLabelText('Buscar placa')).toHaveValue('abc')
    expect(lista().queryByRole('button', { name: /^ZZZ999/ })).not.toBeInTheDocument()
  })

  it('el botón Ver detalle de la fila navega a la ficha', async () => {
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Ver detalle de ABC123' }))
    expect(await screen.findByRole('heading', { name: 'Detalle' })).toBeInTheDocument()
  })

  it('muestra chips con conteos, cifras calculadas y la leyenda del mapa', async () => {
    pantalla()
    await within(await cargada()).findByRole('button', { name: /^ABC123/ })
    const activo = screen.getByRole('button', { name: 'Activo 1' })
    fireEvent.click(activo)
    await waitFor(() => expect(activo).toHaveAttribute('aria-pressed', 'true'))
    // Los totales son de toda la flota: filtrar no los cambia.
    expect(screen.getByRole('button', { name: 'Disponible 1' })).toBeInTheDocument()
    expect(screen.getByText('Quito')).toBeInTheDocument()
    const kpis = within(screen.getByRole('region', { name: 'Indicadores' }))
    expect(kpis.getByText('Vehículos con señal').nextElementSibling).toHaveTextContent('1 de 2')
    const leyenda = within(screen.getByRole('group', { name: 'Leyenda del mapa' }))
    expect(leyenda.getByText('Sin señal')).toBeInTheDocument()
  })

  it('los de baja quedan fuera del mapa, la lista y las cifras salvo con su filtro', async () => {
    const atender = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation((url, init) =>
      String(url).includes('/fleet/snapshot')
        ? Promise.resolve(
            respuestaJson(
              [
                [A, 'ABC123', 'ACTIVE'],
                [B, 'BAJ001', 'DECOMMISSIONED'],
              ].map(([vehicleId, plate, status]) => ({
                vehicleId,
                ts: new Date().toISOString(),
                lat: -0.18,
                lon: -78.47,
                speedKmh: 5,
                headingDeg: null,
                plate,
                status,
              })),
            ),
          )
        : atender(url, init),
    )
    pantalla()
    await within(await cargada()).findByRole('button', { name: /^ABC123/ })

    expect(lista().queryByRole('button', { name: /BAJ001/ })).not.toBeInTheDocument()
    expect(screen.getByTestId('mapa')).toHaveTextContent('1 marcadores')
    expect(screen.getByRole('button', { name: 'Activo 1' })).toBeInTheDocument()
    const kpis = within(screen.getByRole('region', { name: 'Indicadores' }))
    expect(kpis.getByText('Vehículos con señal').nextElementSibling).toHaveTextContent('1 de 1')
    const leyenda = within(screen.getByRole('group', { name: 'Leyenda del mapa' }))
    expect(leyenda.queryByText('De baja')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'De baja 1' }))

    expect(await lista().findByRole('button', { name: /^BAJ001/ })).toBeInTheDocument()
    expect(lista().queryByRole('button', { name: /^ABC123/ })).not.toBeInTheDocument()
    expect(leyenda.getByText('De baja')).toBeInTheDocument()
  })

  it('con 100 vehículos en movimiento, una lectura no repinta el panel de alertas', async () => {
    const atender = fetchMock.getMockImplementation()!
    const flota = Array.from({ length: 100 }, (_, i) => ({
      vehicleId: i === 0 ? A : `v${i}`,
      ts: new Date().toISOString(),
      lat: -0.18,
      lon: -78.47,
      speedKmh: 20,
      headingDeg: null,
      plate: i === 0 ? 'ABC123' : `PBA-${1000 + i}`,
      status: 'ACTIVE',
    }))
    fetchMock.mockImplementation((url, init) =>
      String(url).includes('/fleet/snapshot')
        ? Promise.resolve(respuestaJson(flota))
        : atender(url, init),
    )
    pantalla()
    const panel = within(await screen.findByRole('region', { name: 'Alertas operativas' }))
    await panel.findByRole('button', { name: /^ABC123/ })
    // Instantánea, alertas, totales y los dos avisos de pico y placa: que todo haya llegado.
    await waitFor(() => expect(fetchMock.mock.calls).toHaveLength(5))
    await act(() => new Promise((r) => setTimeout(r, 50)))
    const antes = panelPintado.veces

    for (const { vehicleId } of flota) {
      act(() =>
        useFlotaStore.getState().aplicarEvento({
          schemaVersion: 1,
          tipo: 'position',
          vehicleId,
          datos: { lat: -0.19, lon: -78.47, speedKmh: 40, ts: new Date().toISOString() },
        }),
      )
    }

    expect(panelPintado.veces).toBe(antes)
  })

  it('muestra el panel de alertas operativas con la placa y lo que pasó', async () => {
    pantalla()
    const panel = within(await screen.findByRole('region', { name: 'Alertas operativas' }))
    const alerta = await panel.findByRole('button', { name: /^ABC123/ })
    expect(alerta).toHaveTextContent('Estuvo detenido más tiempo del permitido')
    expect(panel.queryByRole('link')).not.toBeInTheDocument()
  })

  it('avisa arriba del todo lo que falta planificar', async () => {
    useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION']))
    const habitual = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation((url, init) =>
      String(url).includes('/workday-notices')
        ? Promise.resolve(
            respuestaJson({
              notices: [],
              unscheduledPackages: [
                { deliveryId: 'd1', code: 'PQ-1', recipient: 'Ana', reason: 'FREE' },
              ],
            }),
          )
        : habitual(url, init),
    )
    pantalla()
    const aviso = await screen.findByText('Por planificar: 1 paquete sin ruta')
    expect(aviso.compareDocumentPosition(await cargada())).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
})
