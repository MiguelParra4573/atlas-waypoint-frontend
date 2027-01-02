import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '../../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../../auth/testing'
import { jornadaDePrueba, paquete, parada, sinTrazo } from '../detalle/testing'
import type { Jornada, ResumenJornada } from '../types'
import { HojaPage } from './HojaPage'
import { HojasDelDiaPage } from './HojasDelDiaPage'
import { TOPE_MS } from './useEsperaDeMapas'
import { A_LA_VEZ } from './useJornadasAImprimir'

vi.mock('react-leaflet', () => ({
  MapContainer: (p: { children: ReactNode }) => <div>{p.children}</div>,
  Marker: (p: { title: string }) => <span>{p.title}</span>,
  Polyline: (p: { pathOptions: { dashArray?: string } }) => (
    <i data-testid={p.pathOptions.dashArray ? 'regreso' : 'linea'} />
  ),
  TileLayer: (p: { eventHandlers: { load: () => void; tileerror: () => void } }) => (
    <>
      <button type="button" data-testid="teselas" onClick={p.eventHandlers.load} />
      <button type="button" data-testid="tesela-rota" onClick={p.eventHandlers.tileerror} />
    </>
  ),
}))

let jornadas: Jornada[]
let rotas: Set<string>
let enVuelo = 0
let maximoEnVuelo = 0

const resumen = (j: Jornada): ResumenJornada => ({
  id: j.id,
  version: j.version,
  date: j.date,
  vehicle: j.vehicle,
  center: j.center,
  status: j.status,
  stopCount: j.stops.length,
  packageCount: 1,
  totalKg: j.totalKg,
  routeStatus: j.route.status,
  departureAt: j.departureAt,
  returnLimitAt: j.returnLimitAt,
  overtimeMinutes: 0,
  issues: [],
})

const ruta = (n: number, cambios: Partial<Jornada> = {}) =>
  jornadaDePrueba({
    id: `j${n}`,
    status: 'CONFIRMED',
    vehicle: { id: `v${n}`, plate: `PBA-000${n}`, capacityKg: 1000 },
    ...cambios,
  })

function abrir(direccion: string) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider
        router={createMemoryRouter(
          [
            { path: '/jornadas/hojas', element: <HojasDelDiaPage /> },
            { path: '/jornadas/:id/hoja', element: <HojaPage /> },
          ],
          { initialEntries: [direccion] },
        )}
      />
    </QueryClientProvider>,
  )
}

const imprimir = () => screen.getByRole('button', { name: /^Imprimir/ })
const hojas = () => screen.getAllByRole('article')
const cargarMapas = () => screen.getAllByTestId('teselas').forEach((b) => fireEvent.click(b))

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('print', vi.fn())
  useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION']))
  jornadas = [ruta(1)]
  rotas = new Set()
  enVuelo = 0
  maximoEnVuelo = 0
  fetchMock.mockImplementation(async (entrada) => {
    const id = /\/workdays\/([^/?]+)/.exec(String(entrada))?.[1]
    if (!id) return respuestaJson(jornadas.map(resumen))
    maximoEnVuelo = Math.max(maximoEnVuelo, ++enVuelo)
    await new Promise((seguir) => setTimeout(seguir, 5))
    enVuelo--
    if (rotas.has(id)) return respuestaJson({}, 500)
    return respuestaJson(jornadas.find((j) => j.id === id))
  })
})

afterEach(() => {
  vi.useRealTimers()
  useSessionStore.getState().clear()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

describe('la hoja de una ruta', () => {
  it('lleva todo lo que necesita quien reparte', async () => {
    jornadas = [
      ruta(1, {
        id: 'j1',
        stops: [
          parada('s1', 'A', 'Avenida Uno'),
          parada('s2', 'B', 'Calle Dos', {
            packages: [paquete('PQ-9', { cargoKg: 12 }), paquete('PQ-10')],
          }),
        ],
        loadOrder: ['s2', 's1'],
      }),
    ]
    abrir('/jornadas/j1/hoja')

    const hoja = within(await screen.findByRole('article'))
    expect(hoja.getByRole('heading', { level: 1 })).toHaveTextContent('PBA-0001')
    expect(hoja.getByText(/Lunes 4 de enero de 2027/)).toBeInTheDocument()
    for (const texto of ['Rosa Paz', 'Bodega Norte', '08:00', '15:30', '18:00', '300 kg']) {
      expect(hoja.getByText(texto)).toBeInTheDocument()
    }
    expect(hoja.getByText('Carga primero la B y al final la A.')).toBeInTheDocument()
    const carga = within(hoja.getByRole('list', { name: 'Orden de carga' })).getAllByRole(
      'listitem',
    )
    expect(carga.map((li) => li.textContent)).toEqual(['BPQ-9PQ-10', 'APQ-s1'])
    const entregas = within(hoja.getByRole('list', { name: 'Paradas en orden' }))
    expect(entregas.getByText('Avenida Uno')).toBeInTheDocument()
    expect(entregas.getByText('Cliente de PQ-9', { exact: false })).toHaveTextContent(
      'PQ-9 · Cliente de PQ-9 · 12 kg · de 09:00 a 17:00',
    )
    expect(entregas.getAllByText('No entregado')).toHaveLength(3)
    expect(screen.queryByText('BORRADOR: puede cambiar')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver a la ruta' })).toHaveAttribute(
      'href',
      '/jornadas/j1',
    )
    expect(screen.getByTestId('regreso')).toBeInTheDocument()
  })

  it('sin conductor deja una línea para escribirlo', async () => {
    jornadas = [ruta(1, { driverName: null })]
    abrir('/jornadas/j1/hoja')

    expect(await screen.findByLabelText('Para escribirlo')).toBeInTheDocument()
  })

  it.each([
    ['DRAFT', true],
    ['CONFIRMED', false],
    ['IN_PROGRESS', false],
    ['CLOSED', false],
  ] as const)('en %s dice que es borrador: %s', async (status, borrador) => {
    jornadas = [ruta(1, { status })]
    abrir('/jornadas/j1/hoja')

    await screen.findByRole('article')
    expect(screen.queryByText('BORRADOR: puede cambiar') !== null).toBe(borrador)
  })

  it('cancelada no tiene hoja', async () => {
    jornadas = [ruta(1, { status: 'CANCELLED' })]
    abrir('/jornadas/j1/hoja')

    expect(await screen.findByRole('alert')).toHaveTextContent('cancelada')
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Imprimir' })).not.toBeInTheDocument()
  })

  it('sin trazo sale igual y lo dice', async () => {
    jornadas = [sinTrazo(ruta(1))]
    abrir('/jornadas/j1/hoja')

    expect(await screen.findByText(/Sin trazo por las calles/)).toBeInTheDocument()
    expect(screen.queryByTestId('regreso')).not.toBeInTheDocument()
    expect(screen.getByText('Sin calcular')).toBeInTheDocument()
  })

  it('espera a que carguen las teselas para imprimir', async () => {
    abrir('/jornadas/j1/hoja')
    await screen.findByRole('article')
    expect(imprimir()).toBeDisabled()

    cargarMapas()

    expect(imprimir()).toBeEnabled()
    fireEvent.click(imprimir())
    expect(window.print).toHaveBeenCalledTimes(1)
    expect(screen.queryByText(/El mapa no cargó completo/)).not.toBeInTheDocument()
  })

  it('si el mapa no carga, a los pocos segundos deja imprimir y lo dice', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    abrir('/jornadas/j1/hoja')
    await screen.findByRole('article')

    act(() => void vi.advanceTimersByTime(TOPE_MS))

    expect(imprimir()).toBeEnabled()
    expect(screen.getByText(/El mapa no cargó completo/)).toBeInTheDocument()
  })

  it('con teselas que fallan, lo dice', async () => {
    abrir('/jornadas/j1/hoja')
    await screen.findByRole('article')

    fireEvent.click(screen.getByTestId('tesela-rota'))
    cargarMapas()

    expect(screen.getByText(/El mapa no cargó completo/)).toBeInTheDocument()
  })
})

describe('las hojas del día', () => {
  const DIA = '/jornadas/hojas?dia=2027-01-04'

  it('trae una por cada ruta confirmada, de pocas en pocas, y espera todos los mapas', async () => {
    jornadas = [1, 2, 3, 4, 5, 6].map((n) => ruta(n))
    jornadas.push(ruta(7, { status: 'DRAFT' }), ruta(8, { status: 'CANCELLED' }))
    abrir(DIA)

    await vi.waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(6))
    expect(maximoEnVuelo).toBe(A_LA_VEZ)
    const [primero, ...resto] = screen.getAllByTestId('teselas')
    resto.forEach((b) => fireEvent.click(b))
    expect(imprimir()).toBeDisabled()
    fireEvent.click(primero!)
    await vi.waitFor(() => expect(imprimir()).toBeEnabled())
    expect(imprimir()).toHaveAccessibleName('Imprimir')
  })

  it('si una falla, dice cuál y deja reintentar', async () => {
    jornadas = [ruta(1), ruta(2)]
    rotas.add('j2')
    abrir(DIA)

    expect(await screen.findByRole('alert')).toHaveTextContent('Faltan las hojas de: PBA-0002.')
    expect(hojas()).toHaveLength(1)
    expect(imprimir()).toHaveAccessibleName('Imprimir 1 de 2 hojas')

    rotas.clear()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    await vi.waitFor(() => expect(hojas()).toHaveLength(2))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(imprimir()).toHaveAccessibleName('Imprimir')
  })

  it('sin rutas confirmadas lo dice y no deja imprimir', async () => {
    jornadas = [ruta(1, { status: 'DRAFT' })]
    abrir(DIA)

    expect(
      await screen.findByText(/No hay rutas confirmadas para el lunes 4 de enero/),
    ).toBeVisible()
    expect(imprimir()).toBeDisabled()
  })
})
