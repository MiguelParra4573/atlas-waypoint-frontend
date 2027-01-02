import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useSessionStore } from '../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../auth/testing'
import { JornadasPage } from './JornadasPage'
import { PANTALLAS_DE_JORNADA } from './pantallas'
import type { ResumenJornada } from './types'

const jornada = (
  plate: string,
  date: string,
  cambios: Partial<ResumenJornada> = {},
): ResumenJornada => ({
  id: `${plate}-${date}`,
  version: 1,
  date,
  vehicle: { id: plate, plate, capacityKg: 1000 },
  center: { id: 'c1', name: 'Bodega Norte' },
  status: 'CONFIRMED',
  stopCount: 4,
  packageCount: 9,
  totalKg: 850,
  routeStatus: 'READY',
  distanceM: 23_400,
  departureAt: `${date}T14:00:00Z`,
  plannedReturnAt: `${date}T21:40:00Z`,
  returnLimitAt: `${date}T22:00:00Z`,
  overtimeMinutes: 0,
  issues: [],
  ...cambios,
})

let jornadas: ResumenJornada[]
const SIN_AVISOS = { notices: [], unscheduledPackages: [] }
const responder = (url: unknown) =>
  Promise.resolve(respuestaJson(String(url).includes('/workday-notices') ? SIN_AVISOS : jornadas))

function abrir(ruta = '/jornadas') {
  const router = createMemoryRouter([{ path: '/jornadas', element: <JornadasPage /> }], {
    initialEntries: [ruta],
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

const placas = () =>
  within(screen.getByRole('list', { name: 'Rutas del día' }))
    .getAllByRole('heading')
    .map((h) => h.textContent)

beforeEach(() => {
  // Las 03:00 en UTC del 2 de enero: en Quito todavía es el viernes 1.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-02T03:00:00Z') })
  vi.stubGlobal('fetch', fetchMock)
  useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION']))
  jornadas = [
    jornada('PBA-0001', '2027-01-04'),
    jornada('PBB-0002', '2027-01-04', {
      status: 'DRAFT',
      totalKg: 1200,
      overtimeMinutes: 20,
      routeStatus: 'MISSING',
      distanceM: null,
      plannedReturnAt: null,
      issues: ['VEHICLE_NOT_OPERATIONAL', 'OVER_CAPACITY', 'ROUTE_MISSING', 'OVERTIME'],
    }),
    jornada('PBC-0003', '2027-01-04', { status: 'CANCELLED' }),
  ]
  fetchMock.mockImplementation(responder)
})

afterEach(() => {
  PANTALLAS_DE_JORNADA.detalle = true
  PANTALLAS_DE_JORNADA.planificar = true
  useSessionStore.getState().clear()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('pide de hoy en Quito a 7 días y cuenta las rutas de cada día sin las canceladas', async () => {
  abrir()

  expect(
    await screen.findByRole('button', { name: 'lunes 4 de enero, 2 rutas' }),
  ).toBeInTheDocument()
  expect(fetchMock.mock.calls.map(([u]) => String(u))).toContainEqual(
    expect.stringContaining('/workdays?from=2027-01-01&to=2027-01-08'),
  )
  expect(screen.getByRole('button', { name: 'viernes 1 de enero, hoy, 0 rutas' })).toHaveAttribute(
    'aria-current',
    'date',
  )
  expect(screen.getByText('No hay rutas planificadas para el viernes 1 de enero')).toBeVisible()
})

it('el día elegido queda en la dirección y se puede ir a días anteriores', async () => {
  const router = abrir()

  fireEvent.click(await screen.findByRole('button', { name: /lunes 4 de enero/ }))
  expect(router.state.location.search).toBe('?dia=2027-01-04')

  fireEvent.click(screen.getByRole('button', { name: 'Días anteriores' }))
  expect(router.state.location.search).toBe('?dia=2026-12-27')
  await screen.findByText('No hay rutas planificadas para el domingo 27 de diciembre')
  expect(String(fetchMock.mock.lastCall?.[0])).toContain('from=2026-12-24&to=2026-12-31')
})

it('muestra cada ruta con sus datos y dice los problemas con palabras', async () => {
  abrir('/jornadas?dia=2027-01-04')

  await screen.findByRole('list', { name: 'Rutas del día' })
  expect(placas()).toEqual(['PBA-0001', 'PBB-0002'])
  for (const texto of ['850 kg de 1.000 kg', '23,4 km', '09:00', '16:40', 'Confirmada']) {
    expect(screen.getAllByText(texto).length).toBeGreaterThan(0)
  }
  const problemas = within(screen.getByRole('list', { name: 'Problemas de PBB-0002' }))
  expect(problemas.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    'Vehículo fuera de servicio',
    '200 kg de más',
    'Falta el trazo',
    'Se pasa 20 min',
  ])
})

it('el estado se elige una sola vez, en los totales, y ahí se piden las canceladas', async () => {
  const router = abrir('/jornadas?dia=2027-01-04')

  const totales = within(await screen.findByRole('list', { name: 'Rutas por estado' }))
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  fireEvent.click(totales.getByRole('button', { name: /Cancelada/ }))

  expect(placas()).toEqual(['PBC-0003'])
  expect(router.state.location.search).toBe('?dia=2027-01-04&estado=CANCELLED')
  expect(screen.queryByRole('list', { name: 'Filtros aplicados' })).not.toBeInTheDocument()
})

it('distingue que nada coincide y limpiar conserva el día', async () => {
  const router = abrir('/jornadas?dia=2027-01-04')

  fireEvent.change(await screen.findByRole('searchbox', { name: 'Buscar placa' }), {
    target: { value: 'zzz' },
  })
  await screen.findByText('Ninguna ruta del lunes 4 de enero coincide con los filtros')
  fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))

  expect(placas()).toEqual(['PBA-0001', 'PBB-0002'])
  expect(router.state.location.search).toBe('?dia=2027-01-04')
})

it('un fallo se dice y se puede reintentar', async () => {
  let fallo = false
  fetchMock.mockImplementation((url) => {
    if (fallo || String(url).includes('/workday-notices')) return responder(url)
    fallo = true
    return Promise.resolve(respuestaJson({}, 500))
  })
  abrir('/jornadas?dia=2027-01-04')

  expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar las jornadas.')
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

  expect(await screen.findByRole('list', { name: 'Rutas del día' })).toBeInTheDocument()
})

it('mientras no existan las otras pantallas no enlaza a ellas', async () => {
  PANTALLAS_DE_JORNADA.detalle = false
  PANTALLAS_DE_JORNADA.planificar = false
  useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION', 'GESTIONAR_ENTREGAS']))
  abrir('/jornadas?dia=2027-01-04')

  await screen.findByRole('list', { name: 'Rutas del día' })
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
})

it.each([
  [['VER_OPERACION', 'GESTIONAR_ENTREGAS'], true],
  [['VER_OPERACION'], false],
])('con las pantallas activadas y %j, Planificar: %s', async (permisos, planifica) => {
  useSessionStore.getState().setAccessToken(jwtDePrueba(permisos))
  abrir('/jornadas?dia=2027-01-04')

  expect(await screen.findByRole('link', { name: 'Ver la ruta de PBA-0001' })).toHaveAttribute(
    'href',
    '/jornadas/PBA-0001-2027-01-04',
  )
  expect(screen.queryByRole('link', { name: 'Planificar' }) !== null).toBe(planifica)
})

it('ofrece siempre las hojas del día y la de cada ruta confirmada', async () => {
  jornadas.forEach((j) => (j.status = 'CONFIRMED'))
  const uno = jornadas.find((j) => j.date === '2027-01-04')!
  abrir('/jornadas?dia=2027-01-04')

  expect(
    await screen.findByRole('link', { name: `Hoja de ruta de ${uno.vehicle.plate}` }),
  ).toHaveAttribute('href', `/jornadas/${uno.id}/hoja`)
  expect(screen.getByRole('link', { name: 'Hojas de ruta' })).toHaveAttribute(
    'href',
    '/jornadas/hojas?dia=2027-01-04',
  )
})

it('un borrador no ofrece su hoja en la lista', async () => {
  jornadas.forEach((j) => (j.status = 'DRAFT'))
  abrir('/jornadas?dia=2027-01-04')

  await screen.findByRole('list', { name: 'Rutas del día' })
  expect(screen.queryByRole('link', { name: /^Hoja de ruta de/ })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Hojas de ruta' })).toBeInTheDocument()
})

it('avisa entre la cabecera y los días lo que falta planificar', async () => {
  fetchMock.mockImplementation((url) =>
    String(url).includes('/workday-notices')
      ? Promise.resolve(
          respuestaJson({
            notices: [],
            unscheduledPackages: [
              { deliveryId: 'd1', code: 'PQ-1', recipient: 'Ana', reason: 'FREE' },
            ],
          }),
        )
      : responder(url),
  )
  abrir()

  const aviso = await screen.findByText('Por planificar: 1 paquete sin ruta')
  const dias = screen.getByRole('button', { name: 'Días anteriores' })
  expect(aviso.compareDocumentPosition(dias)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
})
