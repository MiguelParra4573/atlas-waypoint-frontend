import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useSessionStore } from '../../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../../auth/testing'
import type { Jornada } from '../types'
import { JornadaPage } from './JornadaPage'
import { enOrden } from './reglas'
import { jornadaDePrueba, paquete, parada, sinTrazo } from './testing'

const mapa = vi.hoisted(() => ({
  fitBounds: vi.fn<(...a: unknown[]) => void>(),
  clic: null as null | ((e: unknown) => void),
}))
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
  Polyline: (p: { positions: unknown[]; pathOptions: { dashArray?: string; opacity: number } }) => (
    <div
      data-testid={p.pathOptions.dashArray ? 'regreso' : 'ida'}
      data-tramos={p.positions.length}
      data-opacidad={p.pathOptions.opacity}
    />
  ),
  TileLayer: () => null,
  Tooltip: () => null,
  Circle: () => null,
  useMap: () => ({ ...mapa, flyTo: () => {}, flyToBounds: () => {} }),
  useMapEvents: (h: { click: (e: unknown) => void }) => {
    mapa.clic = h.click
    return null
  },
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

/** La jornada como la deja el servidor al aceptar ese orden. */
function conOrden(j: Jornada, { stopIds }: { stopIds: string[] }): Jornada {
  return { ...j, version: j.version + 1, stops: enOrden(j.stops, stopIds) }
}

const aceptarOrden = (_: string, cuerpo: unknown) => {
  servidor = conOrden(servidor, cuerpo as { stopIds: string[] })
  return respuestaJson(servidor)
}

const pulsar = (nombre: string) => fireEvent.click(screen.getByRole('button', { name: nombre }))

/** El orden se guarda tras una espera corta. */
const alGuardar = (cuantas: number) =>
  waitFor(() => expect(escrituras).toHaveLength(cuantas), { timeout: 3000 })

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
  // Un tramo por parada, sin rectas entre ellos.
  expect(screen.getByTestId('ida')).toHaveAttribute('data-tramos', '3')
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

it('reordena al momento, anuncia el lugar y guarda los pasos seguidos de una sola vez', async () => {
  alEscribir = aceptarOrden
  abrir()
  await screen.findByRole('list', { name: 'Paradas en orden' })

  pulsar('Subir la parada C: Pasaje Tres')
  pulsar('Subir la parada B: Pasaje Tres')

  expect(direcciones()).toEqual(['APasaje Tres', 'BAvenida Uno', 'CCalle Dos'])
  expect(screen.getByText('Pasaje Tres pasó al lugar 1 de 3.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Subir la parada A: Pasaje Tres' })).toHaveFocus()
  expect(screen.getByText('Recalculando horas y trazo…')).toBeInTheDocument()
  expect(screen.getByTestId('ida')).toHaveAttribute('data-opacidad', '0.3')
  expect(escrituras).toEqual([])

  await alGuardar(1)
  expect(escrituras[0]).toEqual({
    metodo: 'PUT',
    ruta: '/workdays/j1/order',
    cuerpo: { version: 3, stopIds: ['s3', 's1', 's2'] },
  })
  await waitFor(() =>
    expect(screen.queryByText('Recalculando horas y trazo…')).not.toBeInTheDocument(),
  )
  // Reordenar no vuelve a encuadrar: son las mismas paradas.
  expect(mapa.fitBounds).toHaveBeenCalledTimes(1)
})

it('lo que se mueve mientras se guarda sale después, con la versión nueva', async () => {
  let responder: () => void = () => {}
  alEscribir = (ruta, cuerpo) =>
    new Promise<Response>((resolver) => {
      responder = () => resolver(aceptarOrden(ruta, cuerpo))
    })
  abrir()
  await screen.findByRole('list', { name: 'Paradas en orden' })

  pulsar('Bajar la parada A: Avenida Uno')
  await alGuardar(1)
  // Vuelve a como estaba mientras el primer cambio sigue en camino.
  pulsar('Subir la parada B: Avenida Uno')
  await new Promise((seguir) => setTimeout(seguir, 900))
  expect(escrituras).toHaveLength(1)
  responder()

  await alGuardar(2)
  expect(escrituras[1]?.cuerpo).toEqual({ version: 4, stopIds: ['s1', 's2', 's3'] })
  expect(direcciones()).toEqual(['AAvenida Uno', 'BCalle Dos', 'CPasaje Tres'])
  responder()
})

it('si la jornada cambió vuelve al orden del servidor, lo dice y la recarga', async () => {
  alEscribir = () => {
    servidor = { ...servidor, version: 9, driverName: 'Luis Mora' }
    return respuestaJson({ detail: 'La jornada cambió mientras tanto.' }, 409)
  }
  abrir()
  await screen.findByRole('list', { name: 'Paradas en orden' })

  pulsar('Bajar la parada A: Avenida Uno')

  expect(
    await screen.findByText(
      'No se guardó el orden. La jornada cambió mientras tanto.',
      {},
      { timeout: 3000 },
    ),
  ).toBeInTheDocument()
  expect(direcciones()).toEqual(['AAvenida Uno', 'BCalle Dos', 'CPasaje Tres'])
  expect(screen.getByText(/Luis Mora/)).toBeInTheDocument()
})

it('al salir de la pantalla guarda sin esperar', async () => {
  alEscribir = aceptarOrden
  const router = abrir()
  await screen.findByRole('list', { name: 'Paradas en orden' })

  pulsar('Bajar la parada A: Avenida Uno')
  await router.navigate('/jornadas')

  await waitFor(() => expect(escrituras).toHaveLength(1), { timeout: 300 })
})

it('arrastrar una parada la cambia de lugar y guarda al soltar', async () => {
  alEscribir = aceptarOrden
  abrir()
  const lista = await screen.findByRole('list', { name: 'Paradas en orden' })
  // Sin maquetación en las pruebas: cada fila mide 100 px según su lugar en la lista.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const i = [...lista.children].indexOf(this)
    return { top: i * 100, height: 100 } as DOMRect
  })

  const agarre = lista.querySelector('[data-parada="s1"] .jornada__agarre') as Element
  fireEvent.pointerDown(agarre, { button: 0 })
  fireEvent.pointerMove(window, { clientY: 290 })
  expect(direcciones()).toEqual(['ACalle Dos', 'BPasaje Tres', 'CAvenida Uno'])
  fireEvent.pointerUp(window)

  await alGuardar(1)
  expect(escrituras[0]?.cuerpo).toEqual({ version: 3, stopIds: ['s2', 's3', 's1'] })
  vi.restoreAllMocks()
})

it('sin permiso de gestión se lee todo y no hay cómo cambiar nada', async () => {
  useSessionStore.getState().clear()
  conPermiso()
  abrir()
  await screen.findByRole('list', { name: 'Paradas en orden' })

  expect(screen.queryByRole('button', { name: /Subir|Bajar/ })).not.toBeInTheDocument()
  expect(screen.queryByText(/El orden es una sugerencia/)).not.toBeInTheDocument()
})

const botones = () => screen.queryAllByRole('button').map((b) => b.textContent)
const DE_ESTADO = [
  'Confirmar',
  'Reabrir para corregir',
  'Cambiar vehículo',
  'Cancelar jornada',
] as const

it.each([
  ['DRAFT', ['Confirmar', 'Cambiar vehículo', 'Cancelar jornada']],
  ['CONFIRMED', ['Reabrir para corregir', 'Cambiar vehículo', 'Cancelar jornada']],
  ['IN_PROGRESS', []],
  ['CLOSED', []],
  ['CANCELLED', []],
] as const)('en %s ofrece %j', async (status, esperados) => {
  servidor.status = status
  abrir()
  await screen.findByRole('list', { name: 'Paradas en orden' })

  expect(DE_ESTADO.filter((nombre) => botones().includes(nombre))).toEqual(esperados)
  expect(screen.queryAllByRole('button', { name: /^Subir/ }).length > 0).toBe(status === 'DRAFT')
})

it('sin permiso no aparece ninguna acción', async () => {
  useSessionStore.getState().clear()
  conPermiso()
  servidor = sinTrazo(servidor)
  abrir()
  await screen.findByRole('list', { name: 'Paradas en orden' })

  for (const nombre of [...DE_ESTADO, 'Reintentar el trazo']) {
    expect(botones()).not.toContain(nombre)
  }
})

it('confirma enviando la versión y el siguiente cambio usa la que volvió', async () => {
  alEscribir = (ruta) => {
    const status = ruta.endsWith('confirm') ? 'CONFIRMED' : 'DRAFT'
    servidor = { ...servidor, status, version: servidor.version + 1 }
    return respuestaJson(servidor)
  }
  abrir()

  fireEvent.click(await screen.findByRole('button', { name: 'Confirmar' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Reabrir para corregir' }))
  await screen.findByRole('button', { name: 'Confirmar' })

  expect(escrituras).toEqual([
    { metodo: 'POST', ruta: '/workdays/j1/confirm', cuerpo: { version: 3 } },
    { metodo: 'POST', ruta: '/workdays/j1/reopen', cuerpo: { version: 4 } },
  ])
})

it('pasarse de hora no impide confirmar, pero se avisa antes', async () => {
  servidor.issues = ['OVERTIME']
  servidor.route.overtimeMinutes = 20
  abrir()

  fireEvent.click(await screen.findByRole('button', { name: 'Confirmar' }))

  const pregunta = screen.getByRole('alertdialog')
  expect(pregunta).toHaveTextContent('El regreso previsto se pasa 20 min de las 18:00.')
  expect(escrituras).toEqual([])
  fireEvent.click(within(pregunta).getByRole('button', { name: 'Confirmar' }))
  await waitFor(() => expect(escrituras).toHaveLength(1))
})

it('con exceso de peso no se confirma, y el cambio de vehículo se ofrece una sola vez', async () => {
  servidor.totalKg = 1200
  servidor.issues = ['OVER_CAPACITY', 'VEHICLE_NOT_OPERATIONAL']
  abrir()

  const confirmar = await screen.findByRole('button', { name: 'Confirmar' })
  expect(confirmar).toBeDisabled()
  expect(confirmar).toHaveAccessibleDescription(/No se puede confirmar todavía.*200 kg de más/)
  expect(screen.getAllByRole('button', { name: 'Cambiar vehículo' })).toHaveLength(1)
})

it('reintenta el trazo y dice si sigue sin salir', async () => {
  servidor = sinTrazo(servidor)
  abrir()

  fireEvent.click(await screen.findByRole('button', { name: 'Reintentar el trazo' }))

  expect(
    await screen.findByText('Seguimos sin poder trazar la ruta. Inténtalo en un momento.'),
  ).toBeInTheDocument()
  expect(escrituras[0]).toEqual({
    metodo: 'POST',
    ruta: '/workdays/j1/route',
    cuerpo: { version: 3 },
  })
})

it('cancelar pide confirmación y deja la jornada en solo lectura', async () => {
  alEscribir = () => {
    servidor = { ...servidor, status: 'CANCELLED', version: 4 }
    return respuestaJson(servidor)
  }
  abrir()

  fireEvent.click(await screen.findByRole('button', { name: 'Cancelar jornada' }))
  expect(escrituras).toEqual([])
  pulsar('Cancelar la jornada')

  expect(await screen.findByText('Cancelada')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Cancelar jornada' })).not.toBeInTheDocument()
})

it('cambia de vehículo entre los operativos y pone el error en su campo', async () => {
  const vehiculo = (id: string, plate: string, acceptsDeliveries = true) => ({
    id,
    plate,
    acceptsDeliveries,
    type: 'VAN',
    typeName: 'Furgoneta',
    status: 'IDLE',
    capacityKg: 900,
  })
  const vehiculos = [
    vehiculo('v1', 'PBA-1234'),
    vehiculo('v2', 'PBB-0002'),
    vehiculo('v3', 'PBC-0003', false),
  ]
  const servir = fetchMock.getMockImplementation() as typeof fetch
  fetchMock.mockImplementation((entrada, init) =>
    String(entrada).includes('/deliveries/assignable-vehicles')
      ? Promise.resolve(respuestaJson(vehiculos))
      : servir(entrada, init),
  )
  alEscribir = () =>
    respuestaJson({ field: 'vehicleId', detail: 'Ese vehículo ya tiene ruta ese día.' }, 422)
  abrir()

  fireEvent.click(await screen.findByRole('button', { name: 'Cambiar vehículo' }))
  const campo = screen.getByRole('combobox', { name: /Vehículo nuevo/ })
  fireEvent.keyDown(campo, { key: 'ArrowDown' })
  expect((await screen.findAllByRole('option')).map((o) => o.textContent)).toEqual([
    expect.stringContaining('PBB-0002'),
  ])
  fireEvent.click(screen.getByRole('option'))
  fireEvent.click(screen.getByRole('button', { name: 'Cambiar' }))

  expect(await screen.findByText('Ese vehículo ya tiene ruta ese día.')).toBeInTheDocument()
  expect(campo).toHaveAttribute('aria-invalid', 'true')
  expect(escrituras[0]).toEqual({
    metodo: 'PUT',
    ruta: '/workdays/j1/vehicle',
    cuerpo: { version: 3, vehicleId: 'v2' },
  })
})

const escribir = (etiqueta: RegExp, valor: string) =>
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } })

it('agrega un paquete con el error en su campo y, si no se ubica, marcando en el mapa', async () => {
  alEscribir = (_, cuerpo) => {
    const { lat } = cuerpo as { lat?: number }
    if (lat === undefined) {
      return respuestaJson(
        { errors: [{ field: 'address', message: 'No encontramos esa dirección.' }] },
        422,
      )
    }
    servidor = {
      ...servidor,
      version: 4,
      stops: [...servidor.stops, parada('s4', 'D', 'Calle Nueva', { packages: [paquete('N-1')] })],
    }
    return respuestaJson(servidor)
  }
  abrir()

  fireEvent.click(await screen.findByRole('button', { name: 'Agregar paquete' }))
  escribir(/^Código/, 'N-1')
  escribir(/^Destinatario/, 'Ana')
  escribir(/^Dirección/, 'Calle Nueva')
  escribir(/^Peso/, '12')
  escribir(/^Desde/, '09:00')
  pulsar('Agregar')

  expect(await screen.findByText('No encontramos esa dirección.')).toBeInTheDocument()
  expect(screen.getByLabelText(/^Dirección/)).toHaveAttribute('aria-invalid', 'true')
  pulsar('Marcar en el mapa')
  act(() => mapa.clic?.({ latlng: { lat: -0.2, lng: -78.5 } }))
  pulsar('Confirmar punto')
  expect(screen.getByLabelText(/^Código/)).toHaveValue('N-1')
  pulsar('Agregar')

  expect(await screen.findByText('Agregamos N-1')).toBeInTheDocument()
  expect(direcciones()).toHaveLength(4)
  expect(escrituras[1]).toEqual({
    metodo: 'POST',
    ruta: '/workdays/j1/packages',
    cuerpo: {
      version: 3,
      code: 'N-1',
      recipient: 'Ana',
      address: 'Calle Nueva',
      cargoKg: '12',
      windowStart: '09:00',
      lat: -0.2,
      lon: -78.5,
    },
  })
  // Cambiaron las paradas: el mapa de la ruta vuelve a encuadrar.
  expect(mapa.fitBounds).toHaveBeenLastCalledWith(
    expect.arrayContaining([[-0.1, -78.4]]),
    expect.anything(),
  )
})

it('quita un paquete tras confirmarlo, con la versión en la dirección', async () => {
  alEscribir = () => {
    servidor = { ...servidor, version: 4, stops: servidor.stops.slice(1) }
    return respuestaJson(servidor)
  }
  abrir()

  fireEvent.click(await screen.findByRole('button', { name: 'Quitar el paquete PQ-s1' }))
  expect(escrituras).toEqual([])
  pulsar('Quitar')

  await waitFor(() => expect(direcciones()).toEqual(['BCalle Dos', 'CPasaje Tres']))
  expect(escrituras[0]).toEqual({
    metodo: 'DELETE',
    ruta: '/workdays/j1/packages/d-PQ-s1?version=3',
    cuerpo: undefined,
  })
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Paradas' })).toHaveFocus())
})

it('el último paquete no se quita: explica que hay que cancelar la jornada', async () => {
  servidor.stops = [parada('s1', 'A', 'Avenida Uno')]
  alEscribir = () => {
    servidor = { ...servidor, status: 'CANCELLED' }
    return respuestaJson(servidor)
  }
  abrir()

  fireEvent.click(await screen.findByRole('button', { name: 'Quitar el paquete PQ-s1' }))
  expect(screen.getByRole('alertdialog')).toHaveTextContent('hay que cancelar la jornada')
  pulsar('Cancelar la jornada')

  await screen.findByText('Cancelada')
  expect(escrituras.map((e) => e.ruta)).toEqual(['/workdays/j1/cancel'])
})

it('confirmada con exceso de peso, dice qué hacer y no ofrece reintentar ni quitar', async () => {
  servidor = { ...servidor, status: 'CONFIRMED', totalKg: 1200 }
  abrir()

  const problemas = await screen.findByRole('region', { name: 'Problemas de la ruta' })
  expect(problemas).toHaveTextContent(
    'Cambia de vehículo o reabre la jornada para quitar paquetes.',
  )
  expect(within(problemas).getByRole('button', { name: 'Cambiar vehículo' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Quitar el paquete/ })).not.toBeInTheDocument()
})

it.each([
  ['DRAFT', false],
  ['CONFIRMED', true],
  ['IN_PROGRESS', false],
  ['CLOSED', false],
] as const)('en %s ofrece la hoja de ruta, como principal: %s', async (status, principal) => {
  servidor = jornadaDePrueba({ status })
  conPermiso()
  abrir()

  const enlace = await screen.findByRole('link', { name: 'Hoja de ruta' })
  expect(enlace).toHaveAttribute('href', '/jornadas/j1/hoja')
  expect(enlace.classList.contains('a-btn--primary')).toBe(principal)
})

it('una cancelada no ofrece hoja de ruta', async () => {
  servidor = jornadaDePrueba({ status: 'CANCELLED' })
  abrir()

  await screen.findByRole('heading', { level: 1 })
  expect(screen.queryByRole('link', { name: 'Hoja de ruta' })).not.toBeInTheDocument()
})
