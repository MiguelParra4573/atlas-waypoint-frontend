import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useSessionStore } from '../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../auth/testing'
import { AvisoDePlanificacion } from './AvisoDePlanificacion'
import { CLAVE_JORNADAS } from './jornadasQueries'
import type { AvisoDelDia, AvisosDeJornada } from './types'

const ruta = (id: string) => ({ id, plate: id, centerName: 'Bodega Norte' })
const placas = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `v${i}`, plate: `PZZ-${1000 + i}` }))
const dia = (date: string, cambios: Partial<AvisoDelDia> = {}): AvisoDelDia => ({
  date,
  draftWorkdays: [],
  workdaysWithIssues: [],
  vehiclesWithoutRoute: [],
  ...cambios,
})
const paquete = (n: number, reason: 'FREE' | 'NOT_DELIVERED') => ({
  deliveryId: `d${n}`,
  code: `PQ-${n}`,
  recipient: `Cliente ${n}`,
  reason,
})

let respuesta: AvisosDeJornada
let cliente: QueryClient

function abrir(flotante = false) {
  cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter>
        <AvisoDePlanificacion flotante={flotante} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const linea = async () => (await screen.findByRole('status')).textContent
const conPermisos = (...permisos: Parameters<typeof jwtDePrueba>[0]) =>
  useSessionStore.getState().setAccessToken(jwtDePrueba(permisos))
const respondido = () => waitFor(() => expect(cliente.isFetching()).toBe(0))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-01T15:00:00Z') })
  vi.stubGlobal('fetch', fetchMock)
  conPermisos('VER_OPERACION')
  respuesta = {
    notices: [
      dia('2027-01-04', {
        draftWorkdays: [ruta('PBA-0001'), ruta('PBA-0002')],
        workdaysWithIssues: [{ ...ruta('PBB-0003'), issues: ['OVER_CAPACITY', 'ROUTE_MISSING'] }],
        vehiclesWithoutRoute: placas(14),
      }),
    ],
    unscheduledPackages: [paquete(1, 'FREE'), paquete(2, 'NOT_DELIVERED')],
  }
  fetchMock.mockImplementation(() => Promise.resolve(respuestaJson(respuesta)))
})

afterEach(() => {
  useSessionStore.getState().clear()
  localStorage.clear()
  fetchMock.mockReset()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('dice la fecha y los totales en una línea', async () => {
  abrir()
  expect(await linea()).toBe(
    'Para el lunes 4 de enero: 2 rutas en borrador · 1 con problemas · 14 vehículos sin ruta · 2 paquetes sin ruta',
  )
  expect(String(fetchMock.mock.calls[0]?.[0])).toContain('/workday-notices/current')
})

it('omite los ceros y usa el singular', async () => {
  respuesta = {
    notices: [
      dia('2027-01-04', { workdaysWithIssues: [{ ...ruta('PBB-0003'), issues: ['OVERTIME'] }] }),
    ],
    unscheduledPackages: [paquete(1, 'FREE')],
  }
  abrir()
  expect(await linea()).toBe('Para el lunes 4 de enero: 1 ruta con problemas · 1 paquete sin ruta')
})

it('fuera de hora solo cuenta los paquetes', async () => {
  respuesta.notices = []
  abrir()
  expect(await linea()).toBe('Por planificar: 2 paquetes sin ruta')
})

it('junta dos fechas en la línea y dice la de cada ruta en el detalle', async () => {
  respuesta = {
    notices: [
      dia('2027-01-02', { draftWorkdays: [ruta('PBA-0001')] }),
      dia('2027-01-04', { vehiclesWithoutRoute: placas(1) }),
    ],
    unscheduledPackages: [],
  }
  abrir()
  expect(await linea()).toBe(
    'Para el sábado 2 de enero y el lunes 4 de enero: 1 ruta en borrador · 1 vehículo sin ruta',
  )
  fireEvent.click(screen.getByRole('button', { name: 'Ver detalle' }))
  expect(screen.getByRole('link', { name: 'PBA-0001' }).closest('li')).toHaveTextContent(
    'sábado 2 de enero',
  )
})

it('sin nada pendiente no muestra nada', async () => {
  respuesta = { notices: [dia('2027-01-04')], unscheduledPackages: [] }
  abrir()
  await respondido()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

it('el detalle enlaza las rutas y dice los problemas, sin listar los vehículos', async () => {
  abrir(true)
  const boton = await screen.findByRole('button', { name: 'Ver detalle' })
  expect(boton).toHaveAttribute('aria-expanded', 'false')
  fireEvent.click(boton)
  expect(boton).toHaveAttribute('aria-expanded', 'true')

  expect(screen.getByRole('link', { name: 'PBA-0001' })).toHaveAttribute(
    'href',
    '/jornadas/PBA-0001',
  )
  const conProblemas = screen.getByRole('link', { name: 'PBB-0003' }).closest('li')
  expect(conProblemas).toHaveTextContent('Carga de más, Falta el trazo')
  expect(screen.getByText('PQ-1').closest('li')).toHaveTextContent('Cliente 1Por asignar')
  expect(screen.getByText('PQ-2').closest('li')).toHaveTextContent('Cliente 2No entregado')
  expect(screen.queryByText(/^PZZ-/)).not.toBeInTheDocument()
})

it('si solo faltan vehículos no ofrece un detalle vacío', async () => {
  respuesta = {
    notices: [dia('2027-01-04', { vehiclesWithoutRoute: placas(3) })],
    unscheduledPackages: [],
  }
  abrir()
  expect(await linea()).toContain('3 vehículos sin ruta')
  expect(screen.queryByRole('button', { name: 'Ver detalle' })).not.toBeInTheDocument()
})

it('se oculta hasta mañana y reaparece con más pendientes o con otra fecha', async () => {
  const ocultar = async () =>
    fireEvent.click(await screen.findByRole('button', { name: 'Ocultar hasta mañana' }))
  const volver = async () => {
    cleanup()
    abrir()
    await respondido()
  }

  abrir()
  await ocultar()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  await volver()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()

  respuesta.unscheduledPackages.push(paquete(3, 'FREE'))
  await volver()
  expect(await linea()).toContain('3 paquetes sin ruta')

  await ocultar()
  respuesta.notices[0]!.date = '2027-01-05'
  await volver()
  expect(await linea()).toContain('martes 5 de enero')

  await ocultar()
  vi.setSystemTime(new Date('2027-01-02T15:00:00Z'))
  await volver()
  expect(await linea()).toContain('martes 5 de enero')
})

it('si el almacenamiento falla, se muestra y se puede ocultar', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('bloqueado')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('bloqueado')
  })
  abrir()
  fireEvent.click(await screen.findByRole('button', { name: 'Ocultar hasta mañana' }))
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

it('en la Torre ofrece planificar solo a quien gestiona entregas', async () => {
  abrir(true)
  await screen.findByRole('status')
  expect(screen.queryByRole('link', { name: 'Planificar' })).not.toBeInTheDocument()
  act(() => conPermisos('VER_OPERACION', 'GESTIONAR_ENTREGAS'))
  expect(screen.getByRole('link', { name: 'Planificar' })).toHaveAttribute(
    'href',
    '/jornadas/planificar',
  )
})

it('en Jornadas no repite el botón de la cabecera', async () => {
  conPermisos('VER_OPERACION', 'GESTIONAR_ENTREGAS')
  abrir()
  await screen.findByRole('status')
  expect(screen.queryByRole('link', { name: 'Planificar' })).not.toBeInTheDocument()
})

it('sin permiso de operación no consulta', () => {
  conPermisos()
  abrir()
  expect(fetchMock).not.toHaveBeenCalled()
})

it('si la consulta falla no muestra nada', async () => {
  fetchMock.mockImplementation(() => Promise.resolve(respuestaJson({}, 500)))
  abrir()
  await waitFor(() => expect(fetchMock).toHaveBeenCalled())
  await respondido()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

it('se actualiza cuando cambian las jornadas', async () => {
  abrir()
  await screen.findByRole('status')
  respuesta = { notices: [], unscheduledPackages: [] }
  await act(() => cliente.invalidateQueries({ queryKey: CLAVE_JORNADAS }))
  await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
})
