import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '../../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../../auth/testing'
import { ToastProvider } from '../../../shared/ui/Toast'
import { SeccionContext } from '../seccionActual'
import { CentrosPage } from './CentrosPage'

const mapa = vi.hoisted(() => ({ clic: null as null | ((e: unknown) => void) }))
vi.mock('react-leaflet', () => ({
  MapContainer: (p: { children: ReactNode; center: number[]; zoom: number }) => (
    <div data-testid="mapa" data-centro={p.center.join()} data-zoom={p.zoom}>
      {p.children}
    </div>
  ),
  Marker: () => null,
  useMap: () => ({ flyTo: () => {}, flyToBounds: () => {} }),
  TileLayer: () => null,
  Tooltip: () => null,
  Circle: () => null,
  useMapEvents: (h: { click: (e: unknown) => void }) => {
    mapa.clic = h.click
    return null
  },
}))

const CENTROS = [
  { id: 'c1', name: 'CD Norte', lat: -0.1, lon: -78.4, address: 'Av. Principal', active: true },
  { id: 'c2', name: 'CD Viejo', lat: -0.2, lon: -78.5, address: null, active: false },
]
const lista = (items: unknown[] = CENTROS) =>
  respuestaJson({ items, page: 0, size: 200, total: items.length })
const llamadas = (metodo: string) =>
  fetchMock.mock.calls.filter(([, init]) => (init?.method ?? 'GET') === metodo)

function pantalla() {
  render(
    <MemoryRouter>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ToastProvider>
          <SeccionContext
            value={{
              etiqueta: 'Centros de distribución',
              grupo: 'Zonas',
              permiso: 'GESTIONAR_ENTREGAS',
            }}
          >
            <CentrosPage />
          </SeccionContext>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('CentrosPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    useSessionStore.getState().setAccessToken(jwtDePrueba(['GESTIONAR_ENTREGAS']))
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
    useSessionStore.getState().clear()
  })

  it('lista los activos por defecto y filtra por inactivos y todos', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(lista()))
    pantalla()

    expect(await screen.findByText('CD Norte')).toBeInTheDocument()
    expect(screen.queryByText('CD Viejo')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'inactivos' } })
    expect(screen.getByText('CD Viejo')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'todos' } })
    expect(screen.getByText('CD Norte')).toBeInTheDocument()
  })

  it('sin permiso de gestión es de solo lectura', async () => {
    useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION']))
    fetchMock.mockImplementation(() => Promise.resolve(lista()))
    pantalla()

    await screen.findByText('CD Norte')
    expect(screen.queryByRole('button', { name: 'Nuevo centro' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Editar/ })).not.toBeInTheDocument()
  })

  it('crea un centro eligiendo la ubicación en el mapa', async () => {
    fetchMock.mockImplementation((_u, init) =>
      Promise.resolve(init?.method === 'POST' ? respuestaJson(CENTROS[0], 201) : lista()),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo centro' }))
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'CD Sur' } })
    act(() => mapa.clic?.({ latlng: { lat: -0.3, lng: -78.5 } }))
    expect(screen.getByLabelText(/Latitud/)).toHaveValue('-0.300000')
    fireEvent.click(screen.getByRole('button', { name: 'Crear centro' }))

    await waitFor(() => expect(llamadas('POST')).toHaveLength(1))
    expect(JSON.parse(String(llamadas('POST')[0]![1]!.body))).toEqual({
      name: 'CD Sur',
      lat: -0.3,
      lon: -78.5,
      address: null,
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('valida coordenadas fuera de Ecuador y muestra el 422 del nombre repetido', async () => {
    fetchMock.mockImplementation((_u, init) =>
      Promise.resolve(
        init?.method === 'POST'
          ? respuestaJson({ status: 422, detail: 'Nombre repetido', field: 'name' }, 422)
          : lista(),
      ),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo centro' }))
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'CD Norte' } })
    const lat = screen.getByLabelText(/Latitud/)
    fireEvent.change(lat, { target: { value: '4.6' } })
    fireEvent.blur(lat)
    fireEvent.change(screen.getByLabelText(/Longitud/), { target: { value: '-78.47' } })
    expect(screen.getByText(/Latitud fuera de Ecuador/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Crear centro' })).toBeDisabled()
    fireEvent.change(lat, { target: { value: '-0.2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear centro' }))

    expect(await screen.findByText('Nombre repetido')).toBeInTheDocument()
  })

  it('edita un centro con PUT', async () => {
    fetchMock.mockImplementation((_u, init) =>
      Promise.resolve(init?.method === 'PUT' ? respuestaJson(CENTROS[0]) : lista()),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Editar CD Norte' }))
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'CD Norte 2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => expect(llamadas('PUT')).toHaveLength(1))
    expect(String(llamadas('PUT')[0]![0])).toMatch(/\/distribution-centers\/c1$/)
    expect(JSON.parse(String(llamadas('PUT')[0]![1]!.body))).toMatchObject({
      name: 'CD Norte 2',
      address: 'Av. Principal',
    })
  })

  it('al editar el mapa abre en lo guardado y al crear en la ciudad', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(lista()))
    pantalla()

    fireEvent.click(await screen.findByRole('button', { name: 'Editar CD Norte' }))
    expect(screen.getByTestId('mapa')).toHaveAttribute('data-centro', '-0.1,-78.4')
    expect(screen.getByTestId('mapa')).toHaveAttribute('data-zoom', '16')
    // Lo que se escribe después no vuelve a centrar el mapa.
    fireEvent.change(screen.getByLabelText(/Latitud/), { target: { value: '-0.3' } })
    expect(screen.getByTestId('mapa')).toHaveAttribute('data-centro', '-0.1,-78.4')
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    fireEvent.click(screen.getByRole('button', { name: 'Nuevo centro' }))
    expect(screen.getByTestId('mapa')).toHaveAttribute('data-centro', '-0.18,-78.47')
    expect(screen.getByRole('combobox', { name: 'Buscar un lugar en el mapa' })).toBeVisible()
  })

  it('da de baja y reactiva con PATCH', async () => {
    fetchMock.mockImplementation((_u, init) =>
      Promise.resolve(
        init?.method === 'PATCH' ? respuestaJson({ ...CENTROS[0], active: false }) : lista(),
      ),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Dar de baja CD Norte' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Dar de baja' }),
    )
    await waitFor(() => expect(llamadas('PATCH')).toHaveLength(1))
    expect(JSON.parse(String(llamadas('PATCH')[0]![1]!.body))).toEqual({ active: false })

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'inactivos' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Reactivar CD Viejo' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Reactivar' }),
    )
    await waitFor(() => expect(llamadas('PATCH')).toHaveLength(2))
    expect(JSON.parse(String(llamadas('PATCH')[1]![1]!.body))).toEqual({ active: true })
  })

  it('las coordenadas solo admiten números y el mapa las sigue llenando', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(lista()))
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo centro' }))
    expect(screen.getByLabelText(/Nombre/)).toHaveAttribute('maxlength', '120')
    expect(screen.getByLabelText(/Dirección/)).toHaveAttribute('maxlength', '200')
    const lat = screen.getByLabelText(/Latitud/)
    fireEvent.change(lat, { target: { value: 'norte' } })
    expect(lat).toHaveValue('')
    act(() => mapa.clic?.({ latlng: { lat: -0.3, lng: -78.5 } }))
    expect(lat).toHaveValue('-0.300000')
    expect(screen.getByLabelText(/Longitud/)).toHaveValue('-78.500000')
  })
})
