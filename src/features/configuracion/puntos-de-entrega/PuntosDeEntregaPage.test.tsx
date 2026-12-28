import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '../../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../../auth/testing'
import { ToastProvider } from '../../../shared/ui/Toast'
import { SeccionContext } from '../seccionActual'
import { PuntosDeEntregaPage } from './PuntosDeEntregaPage'

const mapa = vi.hoisted(() => ({ clic: null as null | ((e: unknown) => void) }))
vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: ReactNode }) => <div data-testid="mapa">{children}</div>,
  TileLayer: () => null,
  Tooltip: () => null,
  Circle: ({
    radius,
    eventHandlers,
  }: {
    radius: number
    eventHandlers?: { click: () => void }
  }) => (
    <div data-testid="circulo" onClick={eventHandlers?.click}>
      {radius}
    </div>
  ),
  Marker: () => <div data-testid="senal" />,
  useMap: () => ({ flyTo: () => {}, flyToBounds: () => {} }),
  useMapEvents: (h: { click: (e: unknown) => void }) => {
    mapa.clic = h.click
    return null
  },
}))

const PUNTOS = [
  { id: 'p1', name: 'Bodega Norte', lat: -0.1, lon: -78.48, radiusM: 150, active: true },
  { id: 'p2', name: 'Cliente Sur', lat: -0.28, lon: -78.54, radiusM: 80, active: true },
]

function pantalla(node: ReactNode = <PuntosDeEntregaPage />) {
  render(
    <MemoryRouter>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ToastProvider>
          <SeccionContext
            value={{
              etiqueta: 'Puntos de entrega',
              grupo: 'Zonas',
              permiso: 'GESTIONAR_GEOCERCAS',
            }}
          >
            {node}
          </SeccionContext>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

const llamadas = (metodo: string) =>
  fetchMock.mock.calls.filter(([, init]) => (init?.method ?? 'GET') === metodo)

describe('PuntosDeEntregaPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    mapa.clic = null
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
    useSessionStore.getState().clear()
  })

  it('elegir un lugar no marca el punto hasta que se pide usarlo', async () => {
    useSessionStore.getState().setAccessToken(jwtDePrueba(['GESTIONAR_GEOCERCAS'], 'ADMIN'))
    const lugar = {
      id: 'l1',
      name: 'Amazonas y Naciones Unidas',
      kind: 'INTERSECTION',
      sector: 'Iñaquito',
      lat: -0.1763,
      lon: -78.4855,
      bounds: { minLat: -0.18, minLon: -78.49, maxLat: -0.17, maxLon: -78.48 },
    }
    fetchMock.mockImplementation((url) =>
      Promise.resolve(
        String(url).includes('/places?')
          ? respuestaJson({ items: [lugar] })
          : respuestaJson({ items: [], page: 0, size: 200, total: 0 }),
      ),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo punto' }))

    fireEvent.change(screen.getByRole('combobox', { name: 'Buscar un lugar en el mapa' }), {
      target: { value: 'amazonas' },
    })
    fireEvent.click(await screen.findByRole('option', { name: /Naciones Unidas/ }))
    expect(screen.getByTestId('senal')).toBeInTheDocument()
    expect(screen.getByLabelText(/Latitud/)).toHaveValue('')

    fireEvent.click(screen.getByRole('button', { name: 'Usar este punto' }))
    expect(screen.getByLabelText(/Latitud/)).toHaveValue('-0.176300')
    expect(screen.getByLabelText(/Longitud/)).toHaveValue('-78.485500')
  })

  it('al elegir un punto en el mapa la tabla salta a su página y lo marca', async () => {
    const muchos = Array.from({ length: 12 }, (_, i) => ({
      ...PUNTOS[0]!,
      id: `p${i + 1}`,
      name: `Punto ${i + 1}`,
      radiusM: i + 1,
    }))
    fetchMock.mockResolvedValue(respuestaJson({ items: muchos, page: 0, size: 200, total: 12 }))
    pantalla()
    await screen.findByText('Punto 1')
    expect(screen.queryByText('Punto 12')).not.toBeInTheDocument()

    fireEvent.click(screen.getAllByTestId('circulo')[11]!)

    expect(screen.getByRole('row', { name: /Punto 12/ })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByText('11–12 de 12')).toBeInTheDocument()
  })

  it('lista los puntos y dibuja un círculo con su radio', async () => {
    fetchMock.mockResolvedValue(respuestaJson({ items: PUNTOS, page: 0, size: 200, total: 2 }))
    pantalla()

    expect(await screen.findByText('Bodega Norte')).toBeInTheDocument()
    expect(screen.getByText('-0.28000, -78.54000')).toBeInTheDocument()
    expect(screen.getAllByTestId('circulo').map((c) => c.textContent)).toEqual(['150', '80'])
  })

  it('filtra por activos, inactivos y todos sobre la lista completa', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        respuestaJson({
          items: [...PUNTOS, { ...PUNTOS[0]!, id: 'p9', name: 'Vieja Bodega', active: false }],
          page: 0,
          size: 200,
          total: 3,
        }),
      ),
    )
    pantalla()
    await screen.findByText('Bodega Norte')
    expect(String(fetchMock.mock.calls[0]![0])).toContain('/locations?active=all')
    expect(screen.queryByText('Vieja Bodega')).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'inactivos' } })
    expect(screen.getByText('Vieja Bodega')).toBeInTheDocument()
    expect(screen.queryByText('Bodega Norte')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Desactivar Vieja Bodega' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Borrar Vieja Bodega' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'todos' } })
    expect(screen.getByText('Bodega Norte')).toBeInTheDocument()
    expect(screen.getByText('3 puntos')).toBeInTheDocument()
  })

  it('crea un punto con la ubicación elegida con clic en el mapa', async () => {
    fetchMock.mockImplementation((_url, init) =>
      Promise.resolve(
        init?.method === 'POST'
          ? respuestaJson({ ...PUNTOS[0], id: 'p3', name: 'Nuevo' }, 201)
          : respuestaJson({ items: [], page: 0, size: 200, total: 0 }),
      ),
    )
    pantalla()
    await screen.findByText('No hay puntos de entrega activos')

    fireEvent.click(screen.getByRole('button', { name: 'Nuevo punto' }))
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Nuevo' } })
    fireEvent.change(screen.getByLabelText(/Radio/), { target: { value: '120' } })
    act(() => mapa.clic?.({ latlng: { lat: -0.2, lng: -78.5 } }))
    expect(screen.getByLabelText(/Latitud/)).toHaveValue('-0.200000')
    expect(screen.getByLabelText(/Longitud/)).toHaveValue('-78.500000')
    fireEvent.click(screen.getByRole('button', { name: 'Crear punto' }))

    await waitFor(() => expect(llamadas('POST')).toHaveLength(1))
    expect(JSON.parse(String(llamadas('POST')[0]![1]!.body))).toEqual({
      name: 'Nuevo',
      lat: -0.2,
      lon: -78.5,
      radiusM: 120,
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('muestra el error por campo si el backend rechaza el punto', async () => {
    fetchMock.mockImplementation((_url, init) =>
      Promise.resolve(
        init?.method === 'POST'
          ? respuestaJson(
              { status: 422, errors: [{ field: 'name', message: 'no debe estar vacío' }] },
              422,
            )
          : respuestaJson({ items: [], page: 0, size: 200, total: 0 }),
      ),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo punto' }))
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Bodega' } })
    fireEvent.change(screen.getByLabelText(/Latitud/), { target: { value: '-0.18' } })
    fireEvent.change(screen.getByLabelText(/Longitud/), { target: { value: '-78.47' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear punto' }))

    expect(await screen.findByText('no debe estar vacío')).toBeInTheDocument()
  })

  it('coordenadas fuera de Ecuador y radio fuera de rango bloquean Crear punto', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(respuestaJson({ items: [], page: 0, size: 200, total: 0 })),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo punto' }))
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Bogotá' } })
    const lat = screen.getByLabelText(/Latitud/)
    fireEvent.change(lat, { target: { value: '4.6' } })
    fireEvent.blur(lat)
    fireEvent.change(screen.getByLabelText(/Longitud/), { target: { value: '-78.47' } })
    const radio = screen.getByLabelText(/Radio/)
    fireEvent.change(radio, { target: { value: '5' } })
    fireEvent.blur(radio)
    expect(screen.getByText(/Latitud fuera de Ecuador/)).toBeInTheDocument()
    expect(screen.getByText(/El radio debe ser un entero entre 10 y 5000/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Crear punto' })).toBeDisabled()
    fireEvent.change(lat, { target: { value: '-0.18' } })
    fireEvent.change(radio, { target: { value: '' } })
    expect(screen.getByRole('button', { name: 'Crear punto' })).toBeEnabled()
  })

  it('si borrar da 409 ofrece desactivar', async () => {
    fetchMock.mockImplementation((_url, init) => {
      const metodo = init?.method ?? 'GET'
      if (metodo === 'DELETE') {
        return Promise.resolve(respuestaJson({ status: 409, detail: 'Punto en uso' }, 409))
      }
      if (metodo === 'POST') {
        return Promise.resolve(respuestaJson({ ...PUNTOS[0], active: false }))
      }
      return Promise.resolve(respuestaJson({ items: PUNTOS, page: 0, size: 200, total: 2 }))
    })
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Borrar Bodega Norte' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Borrar' }))

    const dialogo = await screen.findByRole('alertdialog', { name: 'El punto está en uso' })
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Desactivar' }))

    await waitFor(() =>
      expect(String(llamadas('POST')[0]![0])).toMatch(/\/locations\/p1\/deactivate$/),
    )
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('si borrar da 409 en un punto inactivo solo informa', async () => {
    fetchMock.mockImplementation((_url, init) =>
      Promise.resolve(
        init?.method === 'DELETE'
          ? respuestaJson({ status: 409, detail: 'Punto en uso' }, 409)
          : respuestaJson({
              items: [{ ...PUNTOS[0], active: false }],
              page: 0,
              size: 200,
              total: 1,
            }),
      ),
    )
    pantalla()
    fireEvent.change(await screen.findByLabelText('Estado'), { target: { value: 'inactivos' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Borrar Bodega Norte' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Borrar' }))

    expect(
      await screen.findByText(/no se puede borrar porque lo usan entregas\. Ya está inactivo/),
    ).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(llamadas('POST')).toHaveLength(0)
  })

  it('borra un punto sin uso', async () => {
    fetchMock.mockImplementation((_url, init) =>
      Promise.resolve(
        init?.method === 'DELETE'
          ? new Response(null, { status: 204 })
          : respuestaJson({ items: PUNTOS, page: 0, size: 200, total: 2 }),
      ),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Borrar Cliente Sur' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Borrar' }))

    await waitFor(() => expect(llamadas('DELETE')).toHaveLength(1))
    expect(String(llamadas('DELETE')[0]![0])).toMatch(/\/locations\/p2$/)
  })

  it('radio y coordenadas solo admiten números y se envían recortados', async () => {
    fetchMock.mockImplementation((_url, init) =>
      Promise.resolve(
        init?.method === 'POST'
          ? respuestaJson(PUNTOS[0], 201)
          : respuestaJson({ items: PUNTOS, page: 0, size: 200, total: 2 }),
      ),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo punto' }))
    const radio = screen.getByLabelText(/Radio/)
    const lat = screen.getByLabelText(/Latitud/)
    const lon = screen.getByLabelText(/Longitud/)
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Bodega' } })
    fireEvent.change(radio, { target: { value: '120' } })
    fireEvent.change(radio, { target: { value: '12a' } })
    fireEvent.change(radio, { target: { value: '12000' } })
    fireEvent.change(lat, { target: { value: '-' } })
    expect(lat).toHaveValue('-')
    fireEvent.change(lat, { target: { value: '-0,180653999' } })
    fireEvent.change(lon, { target: { value: '-78.47' } })
    fireEvent.change(lon, { target: { value: '-78.47 oeste' } })
    expect(radio).toHaveValue('120')
    expect(lat).toHaveValue('-0,180653')
    expect(lon).toHaveValue('-78.47')
    fireEvent.click(screen.getByRole('button', { name: 'Crear punto' }))

    await waitFor(() => expect(llamadas('POST')).toHaveLength(1))
    expect(JSON.parse(String(llamadas('POST')[0]![1]!.body))).toEqual({
      name: 'Bodega',
      radiusM: 120,
      lat: -0.180653,
      lon: -78.47,
    })
  })
})
