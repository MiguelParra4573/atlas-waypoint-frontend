import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '../../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../../auth/testing'
import { ToastProvider } from '../../../shared/ui/Toast'
import { SeccionContext } from '../seccionActual'
import type { Vertice } from './editorPoligono'
import { GeocercasPage } from './GeocercasPage'

interface PropsMapa {
  geocercas: { id: string }[]
  dibujando: boolean
  vertices: Vertice[]
  cerrado: boolean
  onSeleccionar: (id: string) => void
  onClicMapa: (v: Vertice) => void
  onMoverVertice: (i: number, v: Vertice) => void
  onEliminarVertice: (i: number) => void
}

// Leaflet necesita un navegador de verdad: el mapa se sustituye por botones que disparan lo mismo.
vi.mock('./GeocercasMapa', () => ({
  GeocercasMapa: (p: PropsMapa) => (
    <div data-testid="mapa">
      <p>{p.geocercas.length} polígonos</p>
      <p>{p.dibujando ? `${p.vertices.length} vértices` : 'sin borrador'}</p>
      <p>{p.cerrado ? 'cerrado' : 'abierto'}</p>
      <button type="button" onClick={() => p.onSeleccionar(p.geocercas.at(-1)!.id)}>
        Elegir la última geocerca
      </button>
      <button type="button" onClick={() => p.onClicMapa({ lat: -0.1, lon: -78.1 })}>
        Clic A
      </button>
      <button type="button" onClick={() => p.onClicMapa({ lat: -0.2, lon: -78.2 })}>
        Clic B
      </button>
      <button type="button" onClick={() => p.onClicMapa({ lat: -0.3, lon: -78.1 })}>
        Clic C
      </button>
      <button type="button" onClick={() => p.onMoverVertice(0, { lat: -0.5, lon: -78.5 })}>
        Mover primer vértice
      </button>
      <button type="button" onClick={() => p.onEliminarVertice(0)}>
        Quitar primer vértice
      </button>
    </div>
  ),
}))

const ORIENTE = {
  id: 'g1',
  name: 'Zona Oriente',
  polygon: [
    { lat: -0.1, lon: -78.4 },
    { lat: -0.2, lon: -78.4 },
    { lat: -0.2, lon: -78.3 },
  ],
  speedLimitKmh: 40,
  active: true,
  fleetWide: false,
  createdAt: '2026-12-01T10:00:00Z',
}
const CENTRO = {
  ...ORIENTE,
  id: 'g2',
  name: 'Centro histórico',
  speedLimitKmh: null,
  active: false,
  fleetWide: true,
}
const VEHICULOS = [
  { id: 'v1', plate: 'PBA-1234', type: 'TRUCK', status: 'ACTIVE' },
  { id: 'v2', plate: 'PCD-5678', type: 'VAN', status: 'IDLE' },
  { id: 'v3', plate: 'PBA-9999', type: 'VAN', status: 'IDLE' },
]

type Ruta = (url: string, init: RequestInit | undefined) => Response | undefined

function simular(...rutas: Ruta[]) {
  fetchMock.mockImplementation((entrada, init) => {
    const url = String(entrada)
    for (const ruta of rutas) {
      const respuesta = ruta(url, init)
      if (respuesta) return Promise.resolve(respuesta)
    }
    return Promise.resolve(respuestaJson({ detail: `sin ruta ${url}` }, 404))
  })
}

const pagina = (items: unknown[]) =>
  respuestaJson({ items, page: 0, size: 200, total: items.length })

const listado: Ruta = (url, init) =>
  url.includes('/geofences?') && (init?.method ?? 'GET') === 'GET'
    ? pagina([ORIENTE, CENTRO])
    : undefined
const vehiculos: Ruta = (url) =>
  url.includes('/vehicles?') && !url.includes('/geofences/') ? pagina(VEHICULOS) : undefined
const sinAsignados: Ruta = (url) =>
  url.includes('/geofences/g1/vehicles?') ? pagina([]) : undefined

function llamadas(metodo: string, trozo: string) {
  return fetchMock.mock.calls.filter(
    ([url, init]) => String(url).includes(trozo) && (init?.method ?? 'GET') === metodo,
  )
}

function cuerpo(metodo: string, trozo: string): unknown {
  const init = llamadas(metodo, trozo)[0]?.[1]
  return JSON.parse(String(init?.body))
}

function Direccion() {
  const { pathname, search } = useLocation()
  return <p data-testid="direccion">{pathname + search}</p>
}

function abrir(permisos = ['GESTIONAR_GEOCERCAS', 'GESTIONAR_FLOTA'], ruta = '/') {
  useSessionStore.getState().setAccessToken(jwtDePrueba(permisos, 'ADMIN'))
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ToastProvider>
        <SeccionContext
          value={{ etiqueta: 'Geocercas', grupo: 'Zonas', permiso: 'GESTIONAR_GEOCERCAS' }}
        >
          <MemoryRouter initialEntries={[ruta]}>
            <GeocercasPage />
            <Direccion />
          </MemoryRouter>
        </SeccionContext>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

const clic = (nombre: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name: nombre }))

async function seleccionarOriente() {
  fireEvent.click(await screen.findByRole('row', { name: /Zona Oriente/ }))
  return screen.getByRole('region', { name: 'Detalle de Zona Oriente' })
}

function dibujarTriangulo() {
  clic('Nueva geocerca')
  clic('Clic A')
  clic('Clic B')
  clic('Clic C')
  clic('Cerrar polígono')
}

describe('GeocercasPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    simular(sinAsignados, listado, vehiculos)
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
    useSessionStore.getState().clear()
  })

  it('muestra propósito y vehículos dentro, con «Otra» y «—» si el servidor no los manda', async () => {
    simular((url) =>
      url.includes('/geofences?')
        ? pagina([
            { ...ORIENTE, purpose: 'RISK', vehiclesInside: 3 },
            { ...CENTRO, vehiclesInside: null },
          ])
        : undefined,
    )
    abrir()

    const riesgo = await screen.findByRole('row', { name: /Zona Oriente/ })
    expect(within(riesgo).getByText('Riesgo')).toBeInTheDocument()
    expect(within(riesgo).getByRole('cell', { name: '3' })).toBeInTheDocument()
    const otra = screen.getByRole('row', { name: /Centro histórico/ })
    expect(within(otra).getByText('Otra')).toBeInTheDocument()
    expect(within(otra).getByRole('cell', { name: '—' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Leyenda del mapa' })).toHaveTextContent(
      'Velocidad reducida',
    )
  })

  it('filtra por texto, propósito y estado, en la tabla y en el mapa', async () => {
    simular((url) =>
      url.includes('/geofences?') ? pagina([{ ...ORIENTE, purpose: 'RISK' }, CENTRO]) : undefined,
    )
    abrir(['GESTIONAR_GEOCERCAS'], '/?proposito=RISK')

    await screen.findByRole('row', { name: /Zona Oriente/ })
    expect(screen.queryByRole('row', { name: /Centro histórico/ })).not.toBeInTheDocument()
    expect(screen.getByText('1 polígonos')).toBeInTheDocument()
    expect(screen.getByText('1 geocerca')).toBeInTheDocument()
    clic('Quitar filtro Propósito: Riesgo')
    expect(screen.getByText('2 polígonos')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'inactiva' } })
    expect(screen.queryByRole('row', { name: /Zona Oriente/ })).not.toBeInTheDocument()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar geocercas' }), {
      target: { value: 'nada' },
    })
    expect(
      await screen.findByText('Ninguna geocerca coincide con los filtros.'),
    ).toBeInTheDocument()
  })

  async function crearDeProposito(
    proposito: string | RegExp,
    respuesta: object,
    permisos: string[],
  ) {
    simular(
      (url, init) =>
        url.endsWith('/geofences') && init?.method === 'POST'
          ? respuestaJson({ ...ORIENTE, id: 'g3', name: 'La Marín', ...respuesta }, 201)
          : undefined,
      listado,
    )
    abrir(permisos)
    await screen.findByRole('row', { name: /Zona Oriente/ })
    dibujarTriangulo()
    clic('Guardar geocerca')
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'La Marín' } })
    fireEvent.click(screen.getByRole('radio', { name: proposito }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Geocerca creada.')).toBeInTheDocument()
  }

  it('tras guardar una zona de riesgo ofrece crear la regla de entrada', async () => {
    await crearDeProposito(/^Riesgo/, { purpose: 'RISK' }, [
      'GESTIONAR_GEOCERCAS',
      'GESTIONAR_ALERTAS',
    ])

    const oferta = screen.getByRole('alertdialog', { name: '¿Avisar cuando entren?' })
    fireEvent.click(within(oferta).getByRole('button', { name: 'Crear regla' }))

    expect(screen.getByTestId('direccion')).toHaveTextContent(
      '/configuracion/reglas-de-alerta?nueva=ZONE_ENTRY&zona=g3&nombre=Entrada+a+La+Mar%C3%ADn',
    )
  })

  it('en reparto no promete crear nada: lleva a la regla de fábrica', async () => {
    await crearDeProposito(/^Reparto/, { purpose: 'DELIVERY' }, [
      'GESTIONAR_GEOCERCAS',
      'GESTIONAR_ALERTAS',
    ])

    const oferta = screen.getByRole('alertdialog', { name: 'Avisos de salida de zona' })
    expect(oferta).toHaveTextContent('No hay que crear nada')
    fireEvent.click(within(oferta).getByRole('button', { name: 'Ver la regla' }))

    expect(screen.getByTestId('direccion')).toHaveTextContent(
      '/configuracion/reglas-de-alerta?tipo=GEOFENCE_EXIT&origen=fabrica',
    )
  })

  it('sin GESTIONAR_ALERTAS no ofrece ninguna regla', async () => {
    await crearDeProposito(/^Riesgo/, { purpose: 'RISK' }, ['GESTIONAR_GEOCERCAS'])

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('lista las geocercas con límite y estado y las pinta en el mapa', async () => {
    abrir()

    const fila = await screen.findByRole('row', { name: /Zona Oriente/ })
    expect(within(fila).getByText('40 km/h')).toBeInTheDocument()
    expect(within(fila).getByText('Activa')).toBeInTheDocument()
    const inactiva = screen.getByRole('row', { name: /Centro histórico/ })
    expect(within(inactiva).getByText('Global')).toBeInTheDocument()
    expect(within(inactiva).getByText('Inactiva')).toBeInTheDocument()
    expect(screen.getByText('2 polígonos')).toBeInTheDocument()
  })

  it('en una zona de riesgo advierte antes de asignar vehículos, sin bloquear', async () => {
    simular(
      sinAsignados,
      (url) =>
        url.includes('/geofences?') ? pagina([{ ...ORIENTE, purpose: 'RISK' }]) : undefined,
      vehiculos,
    )
    abrir()
    const detalle = await seleccionarOriente()

    expect(within(detalle).getByRole('note')).toHaveTextContent(
      '«Salida de zona» la contará como zona permitida',
    )
    expect(await within(detalle).findByRole('checkbox', { name: /PBA-1234/ })).toBeEnabled()
  })

  it('fuera de las zonas de riesgo no advierte nada al asignar', async () => {
    abrir()
    const detalle = await seleccionarOriente()

    expect(within(detalle).queryByRole('note')).not.toBeInTheDocument()
  })

  it('distingue «todos asignados» de una búsqueda sin coincidencias', async () => {
    simular(
      (url) => (url.includes('/geofences/g1/vehicles?') ? pagina(VEHICULOS) : undefined),
      listado,
      vehiculos,
    )
    abrir()
    const detalle = await seleccionarOriente()

    expect(
      await within(detalle).findByText('Todos los vehículos ya están asignados.'),
    ).toBeInTheDocument()
    expect(within(detalle).queryByText('Ningún vehículo coincide.')).not.toBeInTheDocument()
  })

  it('una búsqueda sin coincidencias lo dice', async () => {
    abrir()
    const detalle = await seleccionarOriente()
    await within(detalle).findByRole('checkbox', { name: /PBA-1234/ })

    fireEvent.change(within(detalle).getByRole('searchbox'), { target: { value: 'zzz' } })

    expect(within(detalle).getByText('Ningún vehículo coincide.')).toBeInTheDocument()
  })

  it('al elegir una geocerca en el mapa la tabla salta a su página', async () => {
    const muchas = Array.from({ length: 12 }, (_, i) => ({
      ...ORIENTE,
      id: `z${i + 1}`,
      name: `Zona ${i + 1}`,
    }))
    simular((url) => (url.includes('/geofences?') ? pagina(muchas) : undefined), vehiculos)
    abrir([])
    await screen.findByRole('row', { name: /Zona 1 / })
    expect(screen.queryByRole('row', { name: /Zona 12/ })).not.toBeInTheDocument()

    clic('Elegir la última geocerca')

    expect(screen.getByRole('row', { name: /Zona 12/ })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByText('11–12 de 12')).toBeInTheDocument()
  })

  it('avisa si no se pueden cargar', async () => {
    simular()

    abrir()

    expect(await screen.findByText('No se pudieron cargar las geocercas.')).toBeInTheDocument()
    expect(screen.queryByText(/Aún no hay geocercas/)).not.toBeInTheDocument()
  })

  it('crea una geocerca con los vértices en el orden de los clics', async () => {
    simular(
      (url, init) =>
        url.endsWith('/geofences') && init?.method === 'POST'
          ? respuestaJson({ ...ORIENTE, id: 'g3', name: 'Zona nueva' }, 201)
          : undefined,
      listado,
    )
    abrir()
    await screen.findByRole('row', { name: /Zona Oriente/ })

    dibujarTriangulo()
    fireEvent.click(screen.getByRole('button', { name: 'Mover primer vértice' }))
    clic('Guardar geocerca')
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: ' Zona nueva ' } })
    fireEvent.change(screen.getByLabelText(/Límite/), { target: { value: '60' } })
    fireEvent.click(screen.getByLabelText('Aplica a toda la flota'))
    expect(screen.getByRole('radio', { name: /Otra/ })).toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: /Patio o centro/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(llamadas('POST', '/geofences')).toHaveLength(1))
    expect(cuerpo('POST', '/geofences')).toEqual({
      name: 'Zona nueva',
      polygon: [
        { lat: -0.5, lon: -78.5 },
        { lat: -0.2, lon: -78.2 },
        { lat: -0.3, lon: -78.1 },
      ],
      speedLimitKmh: 60,
      fleetWide: true,
      purpose: 'DEPOT',
    })
    expect(await screen.findByText('Geocerca creada.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('sin borrador')).toBeInTheDocument()
  })

  it('no deja guardar un polígono con menos de tres vértices ni sin cerrar', async () => {
    abrir()
    await screen.findByRole('row', { name: /Zona Oriente/ })

    clic('Nueva geocerca')
    clic('Clic A')
    clic('Clic B')
    expect(screen.getByRole('button', { name: 'Cerrar polígono' })).toBeDisabled()
    clic('Guardar geocerca')
    expect(screen.getByRole('alert')).toHaveTextContent('al menos 3 vértices')

    clic('Clic C')
    clic('Guardar geocerca')
    expect(screen.getByRole('alert')).toHaveTextContent('Cierra el polígono')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('deshacer y quitar vértices reabren el polígono; cancelar descarta el borrador', async () => {
    abrir()
    await screen.findByRole('row', { name: /Zona Oriente/ })

    dibujarTriangulo()
    expect(screen.getByText('cerrado')).toBeInTheDocument()
    clic('Quitar primer vértice')
    expect(screen.getByText('2 vértices')).toBeInTheDocument()
    expect(screen.getByText('abierto')).toBeInTheDocument()
    clic('Deshacer último')
    expect(screen.getByText('1 vértices')).toBeInTheDocument()
    clic('Cancelar')

    expect(screen.getByText('sin borrador')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nueva geocerca' })).toBeEnabled()
  })

  it('cancelar la ventana de datos vuelve al dibujo sin perder los vértices', async () => {
    abrir()
    await screen.findByRole('row', { name: /Zona Oriente/ })

    dibujarTriangulo()
    clic('Guardar geocerca')
    const ventana = screen.getByRole('dialog', { name: 'Nueva geocerca' })
    fireEvent.click(within(ventana).getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('3 vértices')).toBeInTheDocument()
    expect(screen.getByText('cerrado')).toBeInTheDocument()
    expect(screen.getByRole('toolbar', { name: 'Editor de polígono' })).toBeInTheDocument()
    expect(llamadas('POST', '/geofences')).toHaveLength(0)
  })

  it('edita una geocerca existente: carga sus vértices y envía nombre, polígono, límite y alcance', async () => {
    simular(
      (url, init) =>
        url.endsWith('/geofences/g1') && init?.method === 'PUT'
          ? respuestaJson({ ...ORIENTE, speedLimitKmh: 55 })
          : undefined,
      listado,
    )
    abrir()
    const detalle = await seleccionarOriente()

    fireEvent.click(within(detalle).getByRole('button', { name: 'Editar' }))
    expect(screen.getByText('3 vértices')).toBeInTheDocument()
    clic('Mover primer vértice')
    clic('Guardar cambios')

    expect(screen.getByRole('dialog', { name: 'Editar Zona Oriente' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: ' Oriente 2 ' } })
    fireEvent.click(screen.getByLabelText('Aplica a toda la flota'))
    fireEvent.change(screen.getByLabelText(/Límite/), { target: { value: '55' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(llamadas('PUT', '/geofences/g1')).toHaveLength(1))
    expect(cuerpo('PUT', '/geofences/g1')).toEqual({
      name: 'Oriente 2',
      fleetWide: true,
      polygon: [
        { lat: -0.5, lon: -78.5 },
        { lat: -0.2, lon: -78.4 },
        { lat: -0.2, lon: -78.3 },
      ],
      speedLimitKmh: 55,
      purpose: 'OTHER',
    })
    expect(await screen.findByText('Geocerca actualizada.')).toBeInTheDocument()
  })

  it('un límite vacío al editar se envía como null', async () => {
    simular(
      (url, init) =>
        url.endsWith('/geofences/g1') && init?.method === 'PUT'
          ? respuestaJson({ ...ORIENTE, speedLimitKmh: null })
          : undefined,
      listado,
    )
    abrir()
    const detalle = await seleccionarOriente()

    fireEvent.click(within(detalle).getByRole('button', { name: 'Editar' }))
    clic('Guardar cambios')
    fireEvent.change(screen.getByLabelText(/Límite/), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(llamadas('PUT', '/geofences/g1')).toHaveLength(1))
    expect(cuerpo('PUT', '/geofences/g1')).toMatchObject({ speedLimitKmh: null })
  })

  it('muestra el 422 del backend bajo el campo y conserva el panel abierto', async () => {
    simular(
      (url, init) =>
        url.endsWith('/geofences') && init?.method === 'POST'
          ? respuestaJson(
              { status: 422, errors: [{ field: 'name', message: 'Ya existe esa geocerca' }] },
              422,
            )
          : undefined,
      listado,
    )
    abrir()
    await screen.findByRole('row', { name: /Zona Oriente/ })

    dibujarTriangulo()
    clic('Guardar geocerca')
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Zona Oriente' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Ya existe esa geocerca')).toBeInTheDocument()
    expect(screen.getByLabelText(/Nombre/)).toBeInvalid()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('3 vértices', { selector: '.modal__nota' })).toBeInTheDocument()
  })

  it('el nombre admite hasta 100 caracteres', async () => {
    abrir()
    await screen.findByRole('row', { name: /Zona Oriente/ })

    dibujarTriangulo()
    clic('Guardar geocerca')
    const nombre = screen.getByLabelText(/Nombre/)
    fireEvent.change(nombre, { target: { value: 'x'.repeat(101) } })
    fireEvent.blur(nombre)

    expect(screen.getByText('El nombre admite hasta 100 caracteres')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
  })

  it('reactiva una geocerca inactiva', async () => {
    simular(
      (url, init) =>
        url.endsWith('/geofences/g2/reactivate') && init?.method === 'POST'
          ? respuestaJson({ ...CENTRO, active: true })
          : undefined,
      listado,
    )
    abrir()
    fireEvent.click(await screen.findByRole('row', { name: /Centro histórico/ }))
    const detalle = screen.getByRole('region', { name: 'Detalle de Centro histórico' })

    fireEvent.click(within(detalle).getByRole('button', { name: 'Reactivar' }))

    await waitFor(() => expect(llamadas('POST', '/geofences/g2/reactivate')).toHaveLength(1))
    expect(await screen.findByText('Geocerca Centro histórico reactivada.')).toBeInTheDocument()
  })

  it('lista los vehículos asignados y permite desasignarlos', async () => {
    simular(
      (url, init) =>
        /\/vehicles\/v1\/geofences\/g1$/.test(url) && init?.method === 'DELETE'
          ? new Response(null, { status: 204 })
          : undefined,
      (url) => (url.includes('/geofences/g1/vehicles?') ? pagina([VEHICULOS[0]]) : undefined),
      listado,
      vehiculos,
    )
    abrir()
    const detalle = await seleccionarOriente()

    const asignados = await within(detalle).findByRole('list', { name: 'Vehículos asignados' })
    expect(within(asignados).getByText('PBA-1234')).toBeInTheDocument()
    // Un vehículo ya asignado no se ofrece otra vez para asignar.
    await within(detalle).findByLabelText(/PCD-5678/)
    expect(within(detalle).queryByRole('checkbox', { name: /PBA-1234/ })).toBeNull()

    fireEvent.click(within(asignados).getByRole('button', { name: 'Desasignar PBA-1234' }))

    await waitFor(() => expect(llamadas('DELETE', '/vehicles/v1/geofences/g1')).toHaveLength(1))
    expect(await screen.findByText('PBA-1234 desasignado de Zona Oriente.')).toBeInTheDocument()
  })

  it('valida el nombre y el límite antes de llamar al backend', async () => {
    abrir()
    await screen.findByRole('row', { name: /Zona Oriente/ })

    dibujarTriangulo()
    clic('Guardar geocerca')
    fireEvent.blur(screen.getByLabelText(/Nombre/))
    const limite = screen.getByLabelText(/Límite/)
    fireEvent.change(limite, { target: { value: '300' } })
    fireEvent.blur(limite)

    expect(screen.getByText('El nombre es obligatorio')).toBeInTheDocument()
    expect(screen.getByText(/La velocidad debe ser un entero entre 5 y 200/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    expect(llamadas('POST', '/geofences')).toHaveLength(0)
  })

  it('un error de vértices del backend se muestra como mensaje general', async () => {
    simular(
      (url, init) =>
        url.endsWith('/geofences') && init?.method === 'POST'
          ? respuestaJson(
              { status: 422, detail: 'Un polígono debe tener al menos tres', field: 'polygon' },
              422,
            )
          : undefined,
      listado,
    )
    abrir()
    await screen.findByRole('row', { name: /Zona Oriente/ })

    dibujarTriangulo()
    clic('Guardar geocerca')
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Otra' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText(/debe tener al menos tres/)).toBeInTheDocument()
  })

  it('desactiva con confirmación y solo ofrece desactivar las activas', async () => {
    simular(
      (url, init) =>
        url.endsWith('/geofences/g1/deactivate') && init?.method === 'POST'
          ? respuestaJson({ ...ORIENTE, active: false })
          : undefined,
      listado,
    )
    abrir()
    const detalle = await seleccionarOriente()

    fireEvent.click(within(detalle).getByRole('button', { name: 'Desactivar' }))
    const dialogo = screen.getByRole('alertdialog')
    expect(dialogo).toHaveTextContent('Zona Oriente')
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Desactivar' }))

    await waitFor(() => expect(llamadas('POST', '/geofences/g1/deactivate')).toHaveLength(1))
    expect(await screen.findByText('Geocerca Zona Oriente desactivada.')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('row', { name: /Centro histórico/ }))
    const otra = screen.getByRole('region', { name: 'Detalle de Centro histórico' })
    expect(within(otra).queryByRole('button', { name: 'Desactivar' })).not.toBeInTheDocument()
  })

  it('cancelar la confirmación no desactiva nada', async () => {
    abrir()
    const detalle = await seleccionarOriente()

    fireEvent.click(within(detalle).getByRole('button', { name: 'Desactivar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(llamadas('POST', 'deactivate')).toHaveLength(0)
  })

  it('asigna la geocerca a los vehículos elegidos, buscando por placa', async () => {
    simular(
      (url, init) =>
        /\/vehicles\/v\d\/geofences\/g1$/.test(url) && init?.method === 'PUT'
          ? new Response(null, { status: 200 })
          : undefined,
      listado,
      vehiculos,
    )
    abrir()
    const detalle = await seleccionarOriente()

    fireEvent.change(await within(detalle).findByLabelText('Buscar vehículo por placa'), {
      target: { value: 'pba' },
    })
    expect(within(detalle).queryByText('PCD-5678')).not.toBeInTheDocument()
    fireEvent.click(within(detalle).getByLabelText(/PBA-1234/))
    fireEvent.click(within(detalle).getByLabelText(/PBA-9999/))
    fireEvent.click(within(detalle).getByRole('button', { name: 'Asignar a 2 vehículo(s)' }))

    await waitFor(() => expect(llamadas('PUT', '/geofences/g1')).toHaveLength(2))
    expect(llamadas('PUT', '/geofences/g1').map(([url]) => String(url))).toEqual([
      expect.stringContaining('/vehicles/v1/geofences/g1'),
      expect.stringContaining('/vehicles/v3/geofences/g1'),
    ])
    expect(await screen.findByText('Zona Oriente asignada a 2 vehículo(s).')).toBeInTheDocument()
  })

  it('si falla una asignación avisa cuáles y deja marcados los que fallaron', async () => {
    simular(
      (url, init) =>
        init?.method === 'PUT' && url.includes('/vehicles/v2/')
          ? respuestaJson({ detail: 'Vehículo no encontrado' }, 404)
          : init?.method === 'PUT' && url.includes('/geofences/g1')
            ? new Response(null, { status: 200 })
            : undefined,
      listado,
      vehiculos,
    )
    abrir()
    const detalle = await seleccionarOriente()

    fireEvent.click(await within(detalle).findByLabelText(/PBA-1234/))
    fireEvent.click(within(detalle).getByLabelText(/PCD-5678/))
    fireEvent.click(within(detalle).getByRole('button', { name: 'Asignar a 2 vehículo(s)' }))

    expect(await screen.findByText(/Asignada a 1 de 2\. Fallaron: PCD-5678/)).toBeInTheDocument()
    expect(within(detalle).getByLabelText(/PCD-5678/)).toBeChecked()
    expect(within(detalle).getByLabelText(/PBA-1234/)).not.toBeChecked()
  })

  it('sin GESTIONAR_FLOTA oculta la asignación y no consulta los vehículos', async () => {
    abrir(['GESTIONAR_GEOCERCAS'])
    const detalle = await seleccionarOriente()

    expect(within(detalle).queryByText('Asignar vehículos')).not.toBeInTheDocument()
    expect(llamadas('GET', '/vehicles')).toHaveLength(0)
  })

  it('las geocercas de toda la flota no piden asignación', async () => {
    simular((url) =>
      url.includes('/geofences?') ? pagina([{ ...ORIENTE, fleetWide: true }]) : undefined,
    )
    abrir()
    const detalle = await seleccionarOriente()

    expect(within(detalle).getByText('Toda la flota')).toBeInTheDocument()
    expect(within(detalle).queryByText('Asignar vehículos')).not.toBeInTheDocument()
  })

  it('un aviso de error de la desactivación llega como toast', async () => {
    simular(
      (url, init) =>
        url.includes('/deactivate') && init?.method === 'POST'
          ? respuestaJson({ detail: 'Sin permiso' }, 403)
          : undefined,
      listado,
    )
    abrir()
    const detalle = await seleccionarOriente()

    fireEvent.click(within(detalle).getByRole('button', { name: 'Desactivar' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Desactivar' }),
    )

    expect(await screen.findByText('Sin permiso')).toBeInTheDocument()
  })

  it('el límite solo admite hasta tres dígitos', async () => {
    abrir()
    await screen.findByRole('row', { name: /Zona Oriente/ })
    dibujarTriangulo()
    clic('Guardar geocerca')
    const limite = screen.getByLabelText(/Límite/)
    fireEvent.change(limite, { target: { value: '60' } })
    fireEvent.change(limite, { target: { value: '60.5' } })
    fireEvent.change(limite, { target: { value: '6000' } })

    expect(limite).toHaveValue('60')
    expect(screen.getByLabelText(/Nombre/)).toHaveAttribute('maxlength', '100')
  })
})
