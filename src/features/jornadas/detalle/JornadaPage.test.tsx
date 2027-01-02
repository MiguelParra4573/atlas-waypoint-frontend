import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useSessionStore } from '../../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../../auth/testing'
import type { Jornada } from '../types'
import { JornadaPage } from './JornadaPage'
import { jornadaDePrueba, paquete, parada, sinTrazo } from './testing'

const mapa = vi.hoisted(() => ({ fitBounds: vi.fn<(...a: unknown[]) => void>() }))
vi.mock('react-leaflet', () => ({
  MapContainer: (p: { children: ReactNode }) => <div data-testid="mapa">{p.children}</div>,
  Marker: (p: {
    title: string
    zIndexOffset?: number
    eventHandlers?: { click: () => void }
    children?: ReactNode
  }) => (
    <button
      type="button"
      data-destacado={p.zIndexOffset ? 'si' : undefined}
      onClick={p.eventHandlers?.click}
    >
      {p.title}
    </button>
  ),
  Polyline: (p: { pathOptions: { dashArray?: string; opacity: number } }) => (
    <div
      data-testid={p.pathOptions.dashArray ? 'regreso' : 'ida'}
      data-opacidad={p.pathOptions.opacity}
    />
  ),
  TileLayer: () => null,
  Tooltip: () => null,
  useMap: () => mapa,
}))

let servidor: Jornada
/** Las escrituras: la prueba decide qué contesta cada una. */
let alEscribir: (ruta: string, cuerpo: unknown) => Response | Promise<Response>
let escrituras: { metodo: string; ruta: string; cuerpo: unknown }[]

function abrir() {
  const router = createMemoryRouter(
    [
      { path: '/jornadas/:id', element: <JornadaPage /> },
      { path: '/jornadas', element: <p>Lista de jornadas</p> },
    ],
    { initialEntries: ['/jornadas/j1'] },
  )
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

const conPermiso = (...permisos: string[]) =>
  useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION', ...permisos]))

const paradas = () => within(screen.getByRole('list', { name: 'Paradas en orden' }))
const direcciones = () =>
  paradas()
    .getAllByRole('heading')
    .map((h) => h.textContent)

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  conPermiso('GESTIONAR_ENTREGAS')
  servidor = jornadaDePrueba()
  escrituras = []
  alEscribir = () => respuestaJson(servidor)
  fetchMock.mockImplementation(async (entrada, init) => {
    const ruta = String(entrada).replace(/^.*?(?=\/(workdays|deliveries))/, '')
    const metodo = init?.method ?? 'GET'
    if (metodo === 'GET') return respuestaJson(servidor)
    const cuerpo = init?.body ? (JSON.parse(String(init.body)) as unknown) : undefined
    escrituras.push({ metodo, ruta, cuerpo })
    return alEscribir(ruta, cuerpo)
  })
})

afterEach(() => {
  useSessionStore.getState().clear()
  fetchMock.mockReset()
  mapa.fitBounds.mockReset()
  vi.unstubAllGlobals()
})

it('muestra la cabecera, el resumen, las paradas con su letra y el trazo de ida y regreso', async () => {
  abrir()

  expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('PBA-1234')
  expect(screen.getByText('Lunes 4 de enero · Rosa Paz · Sale de Bodega Norte')).toBeVisible()
  expect(screen.getByRole('link', { name: 'Jornadas' })).toHaveAttribute(
    'href',
    '/jornadas?dia=2027-01-04',
  )
  for (const texto of ['300 kg de 1.000 kg', '23,4 km', '08:00', '15:30', '18:00']) {
    expect(screen.getByText(texto)).toBeVisible()
  }
  expect(direcciones()).toEqual(['AAvenida Uno', 'BCalle Dos', 'CPasaje Tres'])
  expect(screen.getByTestId('ida')).toBeInTheDocument()
  expect(screen.getByTestId('regreso')).toBeInTheDocument()
  expect(screen.getByText('El orden es una sugerencia: puedes cambiarlo.')).toBeVisible()
  expect(mapa.fitBounds).toHaveBeenCalledTimes(1)
})

it('pulsar una parada la señala en la lista y en el mapa, y al revés, sin mover el mapa', async () => {
  abrir()
  const enLista = await screen.findByRole('button', { name: 'BCalle Dos' })
  const enMapa = screen.getByRole('button', { name: 'Parada B: Calle Dos' })

  fireEvent.click(enLista)
  expect(enMapa).toHaveAttribute('data-destacado', 'si')

  fireEvent.click(screen.getByRole('button', { name: 'Parada C: Pasaje Tres' }))
  expect(enLista).toHaveAttribute('aria-pressed', 'false')
  expect(screen.getByRole('button', { name: 'CPasaje Tres' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(mapa.fitBounds).toHaveBeenCalledTimes(1)
})

it('sin trazo no dibuja líneas: solo los puntos y el aviso', async () => {
  servidor = sinTrazo(servidor)
  abrir()

  expect(await screen.findByText(/Sin trazo por las calles/)).toBeVisible()
  expect(screen.queryByTestId('ida')).not.toBeInTheDocument()
  expect(screen.queryByTestId('regreso')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Parada A: Avenida Uno' })).toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Problemas de la ruta' })).toHaveTextContent(
    'No se puede confirmar todavíaFalta el trazo',
  )
})

it('avisa cuando la llegada prevista cae después de la franja', async () => {
  servidor.stops[1] = parada('s2', 'B', 'Calle Dos', {
    plannedArrivalAt: '2027-01-04T12:30:00-05:00',
    packages: [paquete('TARDE', { windowEnd: '2027-01-04T12:00:00-05:00' })],
  })
  abrir()

  const avisos = await screen.findAllByText(/Llega después de las/)
  expect(avisos.map((a) => a.textContent)).toEqual(['Llega después de las 12:00'])
})

it('una jornada que no existe lo dice y lleva a la lista', async () => {
  fetchMock.mockImplementation(() =>
    Promise.resolve(respuestaJson({ detail: 'Esta jornada no existe.' }, 404)),
  )
  abrir()

  expect(await screen.findByRole('heading', { name: 'Esta ruta no existe' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Volver a Jornadas' })).toHaveAttribute(
    'href',
    '/jornadas',
  )
})
