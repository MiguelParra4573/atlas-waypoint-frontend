import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../auth/testing'
import { AlertasPage } from './AlertasPage'
import type { Alert, VehiculoEnBandeja } from './alertasApi'

const alerta = (id: string, cambios: Partial<Alert> = {}): Alert => ({
  id,
  vehicleId: 'v1',
  deliveryId: null,
  type: 'SPEEDING',
  severity: 'MEDIUM',
  status: 'ACTIVE',
  triggeredAt: '2026-12-21T10:00:00Z',
  lastSeenAt: null,
  acknowledgedBy: null,
  acknowledgedAt: null,
  resolvedAt: null,
  ...cambios,
})

function vehiculo(
  vehicleId: string,
  plate: string,
  alerts: Alert[],
  cambios: Partial<VehiculoEnBandeja> = {},
): VehiculoEnBandeja {
  return {
    vehicleId,
    plate,
    vehicleStatus: 'ACTIVE',
    driverName: null,
    maxSeverity: 'MEDIUM',
    openCount: alerts.length,
    unacknowledgedCount: alerts.filter((a) => a.status === 'ACTIVE').length,
    lastTriggeredAt: '2026-12-21T10:00:00Z',
    alerts,
    ...cambios,
  }
}

const uno = () =>
  vehiculo(
    'v1',
    'PBA-0091',
    [
      alerta('a1', { severity: 'LOW', type: 'NO_SIGNAL' }),
      alerta('a2', {
        severity: 'HIGH',
        measuredValue: 78,
        thresholdValue: 50,
        zoneName: 'Quito Norte',
      }),
      alerta('a3', { status: 'ACKNOWLEDGED', type: 'LONG_STOP' }),
    ],
    { maxSeverity: 'HIGH', driverName: 'Ana Ruiz' },
  )
const dos = () => vehiculo('v2', 'GYE-1234', [alerta('b1', { vehicleId: 'v2' })])

/** El servidor de la prueba: responde la bandeja actual y apunta lo que se le pide reconocer. */
let filas: VehiculoEnBandeja[]
let total: number | null
let omitidas: string[]
let reconocidos: string[][]

function servidor() {
  fetchMock.mockImplementation((url, init) => {
    if (String(url).endsWith('/alerts/acknowledge')) {
      const { ids } = JSON.parse(String(init?.body)) as { ids: string[] }
      reconocidos.push(ids)
      return Promise.resolve(
        respuestaJson({
          acknowledged: ids.filter((id) => !omitidas.includes(id)),
          skipped: ids.filter((id) => omitidas.includes(id)),
        }),
      )
    }
    return Promise.resolve(
      respuestaJson({
        items: filas,
        page: 0,
        size: 10,
        total: total ?? filas.length,
        openAlerts: 112,
        unacknowledgedAlerts: 97,
      }),
    )
  })
}

const consultas = () =>
  fetchMock.mock.calls.map(([u]) => String(u)).filter((u) => u.includes('/alerts/inbox'))
const ultimaConsulta = () => consultas().at(-1)

function pantalla(ruta = '/alertas') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter([{ path: '/alertas', element: <AlertasPage /> }], {
    initialEntries: [ruta],
  })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { client, router }
}

const conPermisos = (...permisos: string[]) =>
  useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION', ...permisos]))

const resumen = (placa: string) => screen.getByRole('button', { name: new RegExp(`^${placa}`) })
const desplegar = async (placa: string) => {
  await screen.findByText(placa)
  fireEvent.click(resumen(placa))
}
const casilla = (nombre: string) => screen.getByRole('checkbox', { name: nombre })
const elegir = (filtro: string, valor: string) =>
  fireEvent.change(screen.getByLabelText(filtro), { target: { value: valor } })

describe('AlertasPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    filas = [uno(), dos()]
    total = null
    omitidas = []
    reconocidos = []
    servidor()
  })
  afterEach(() => {
    vi.useRealTimers()
    fetchMock.mockReset()
    vi.unstubAllGlobals()
    useSessionStore.getState().clear()
    localStorage.clear()
  })

  it('muestra los totales y una fila por vehículo en el orden del servidor', async () => {
    conPermisos()
    pantalla()

    await screen.findByText('PBA-0091')
    const lista = screen.getByRole('list', { name: 'Vehículos con alertas' })
    expect(within(lista).getAllByRole('listitem')).toHaveLength(2)
    expect(
      within(lista)
        .getAllByText(/^[A-Z]{3}-\d{4}$/)
        .map((e) => e.textContent),
    ).toEqual(['PBA-0091', 'GYE-1234'])

    const fila = resumen('PBA-0091')
    expect(fila).toHaveTextContent('Alta')
    expect(fila).toHaveTextContent('78 km/h en zona de 50 · Quito Norte y 2 más')
    expect(fila).toHaveTextContent('2 sin reconocer')
    expect(fila).toHaveTextContent(/Desde hace \d+/)
    expect(fila).toHaveTextContent('Ana Ruiz')

    const totales = screen.getByLabelText('Totales')
    // La cuenta de vehículos ya la da la barra de filtros: no se repite en una tarjeta.
    expect(totales).not.toHaveTextContent('Vehículos con alertas')
    expect(totales).toHaveTextContent('Alertas abiertas112')
    expect(totales).toHaveTextContent('Sin reconocer97')
  })

  it('«Desde» es el de la alerta que describe la frase, y su tiempo llega hasta ahora', async () => {
    conPermisos()
    const hace = (min: number) => new Date(Date.now() - min * 60_000).toISOString()
    filas = [
      vehiculo(
        'v1',
        'PBA-0091',
        [
          alerta('vieja', { severity: 'LOW', triggeredAt: hace(3 * 60) }),
          alerta('grave', {
            severity: 'HIGH',
            type: 'LONG_STOP',
            measuredValue: 15,
            triggeredAt: hace(10),
          }),
        ],
        { maxSeverity: 'HIGH' },
      ),
    ]
    pantalla()

    await screen.findByText('PBA-0091')
    expect(resumen('PBA-0091')).toHaveTextContent('Detenido 25 min y 1 más')
    expect(resumen('PBA-0091')).toHaveTextContent('Desde hace 10 min')
  })

  it('cada fila lleva al mapa con la alerta que describe, sin otro enlace', async () => {
    conPermisos()
    pantalla()

    const enlace = await screen.findByRole('link', { name: 'Ver PBA-0091 en el mapa' })
    expect(enlace).toHaveAttribute('href', '/flota?vehiculo=v1&alerta=a2')
    expect(screen.getAllByRole('link')).toHaveLength(2)
  })

  it.each([
    ['/alertas', 'Todo reconocido'],
    ['/alertas?placa=PBA', 'Todo reconocido'],
    ['/alertas?estado=ACKNOWLEDGED', '2 reconocidas'],
    ['/alertas?tipo=SPEEDING', '2 reconocidas'],
  ])('en %s, sin nada pendiente a la vista dice «%s»', async (ruta, texto) => {
    conPermisos()
    filas = [
      vehiculo('v1', 'PBA-0091', [
        alerta('a1', { status: 'ACKNOWLEDGED' }),
        alerta('a2', { status: 'ACKNOWLEDGED' }),
      ]),
    ]
    pantalla(ruta)

    await screen.findByText('PBA-0091')
    expect(resumen('PBA-0091')).toHaveTextContent(texto)
  })

  it('al expandir lista cada alerta, la más grave primero', async () => {
    conPermisos()
    pantalla()
    await screen.findByText('PBA-0091')
    const fila = resumen('PBA-0091')
    expect(fila).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(fila)

    expect(fila).toHaveAttribute('aria-expanded', 'true')
    const detalle = document.getElementById(fila.getAttribute('aria-controls')!)!
    const titulos = within(detalle)
      .getAllByRole('heading')
      .map((h) => h.textContent)
    expect(titulos).toEqual(['Exceso de velocidad', 'Parada prolongada', 'Sin señal'])
    expect(within(detalle).getByText('Reconocida')).toBeInTheDocument()
    expect(within(detalle).getAllByText(/Lleva .+ abierta/)).toHaveLength(3)
    expect(within(detalle).getAllByText(/21\/12\/26/)).toHaveLength(3)
  })

  it('lee filtros, búsqueda y página de la dirección', async () => {
    conPermisos()
    total = 42
    pantalla('/alertas?tipo=SPEEDING&gravedad=HIGH&estado=ACTIVE&placa=PBA&pagina=3')

    await screen.findByText('PBA-0091')
    expect(ultimaConsulta()).toContain(
      'type=SPEEDING&severity=HIGH&status=ACTIVE&q=PBA&page=2&size=10',
    )
    expect(screen.getByLabelText('Buscar por placa')).toHaveValue('PBA')
    expect(screen.getByLabelText('Tipo')).toHaveValue('SPEEDING')
    expect(screen.getByLabelText('Gravedad')).toHaveValue('HIGH')
    expect(screen.getByLabelText('Estado')).toHaveValue('ACTIVE')
    const aplicados = screen.getByRole('list', { name: 'Filtros aplicados' })
    expect(
      within(aplicados)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Tipo: Exceso de velocidad', 'Gravedad: Alta', 'Estado: Sin reconocer'])
    expect(screen.getByText('42 vehículos')).toBeInTheDocument()
    expect(screen.getByText('21–30 de 42')).toBeInTheDocument()
  })

  it('escribe filtros y página en la dirección, y un filtro vuelve a la página 1', async () => {
    conPermisos()
    total = 42
    const { router } = pantalla()
    await screen.findByText('PBA-0091')

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    await waitFor(() => expect(router.state.location.search).toBe('?pagina=2'))
    await waitFor(() => expect(ultimaConsulta()).toContain('page=1&size=10'))

    elegir('Gravedad', 'MEDIUM')
    await waitFor(() => expect(router.state.location.search).toBe('?gravedad=MEDIUM'))
    await waitFor(() => expect(ultimaConsulta()).toContain('severity=MEDIUM&page=0'))

    await act(async () => {
      await router.navigate(-1)
    })
    expect(router.state.location.search).toBe('?pagina=2')
    expect(screen.getByLabelText('Gravedad')).toHaveValue('')
    await waitFor(() => expect(screen.getByText('11–20 de 42')).toBeInTheDocument())
  })

  it('busca por placa cuando se deja de teclear, y volver atrás restaura el campo', async () => {
    conPermisos()
    const { router } = pantalla('/alertas?pagina=2')
    total = 42
    await screen.findByText('PBA-0091')
    const campo = screen.getByLabelText('Buscar por placa')

    fireEvent.change(campo, { target: { value: 'P' } })
    fireEvent.change(campo, { target: { value: 'PBA' } })
    expect(consultas().some((u) => u.includes('q='))).toBe(false)

    await waitFor(() => expect(router.state.location.search).toBe('?placa=PBA'))
    await waitFor(() => expect(ultimaConsulta()).toContain('q=PBA&page=0'))
    expect(consultas().some((u) => u.includes('q=P&'))).toBe(false)

    await act(async () => {
      await router.navigate('/alertas?placa=GYE')
    })
    expect(campo).toHaveValue('GYE')
    await act(async () => {
      await router.navigate(-1)
    })
    expect(campo).toHaveValue('PBA')
    await act(() => new Promise((r) => setTimeout(r, 400)))
    expect(router.state.location.search).toBe('?placa=PBA')
  })

  it('cambiar las filas por página conserva la primera fila visible', async () => {
    conPermisos()
    total = 60
    const { router } = pantalla('/alertas?pagina=6')
    await screen.findByText('PBA-0091')

    fireEvent.change(screen.getByLabelText('Filas por página'), { target: { value: '25' } })

    await waitFor(() => expect(router.state.location.search).toBe('?pagina=3'))
    await waitFor(() => expect(ultimaConsulta()).toContain('page=2&size=25'))
  })

  it('una página más allá del final pasa a la última', async () => {
    conPermisos()
    total = 12
    const { router } = pantalla('/alertas?pagina=9')

    await waitFor(() => expect(router.state.location.search).toBe('?pagina=2'))
    await waitFor(() => expect(ultimaConsulta()).toContain('page=1&size=10'))
  })

  it('reconoce una alerta, lo anuncia e invalida la torre y la ficha', async () => {
    conPermisos('RECONOCER_ALERTAS')
    const { client } = pantalla()
    const invalidar = vi.spyOn(client, 'invalidateQueries')
    client.setQueryData(['alertas', 0, 200], { items: [], page: 0, size: 200, total: 0 })
    client.setQueryData(['vehiculo', 'v1', 'alertas'], [])
    await desplegar('PBA-0091')

    fireEvent.click(
      screen.getByRole('button', { name: 'Reconocer Exceso de velocidad de PBA-0091' }),
    )

    expect(await screen.findByText('1 alerta reconocida')).toBeInTheDocument()
    expect(reconocidos).toEqual([['a2']])
    expect(client.getQueryState(['alertas', 0, 200])?.isInvalidated).toBe(true)
    expect(client.getQueryState(['vehiculo', 'v1', 'alertas'])?.isInvalidated).toBe(true)
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ['bandeja'] })
    await waitFor(() => expect(consultas().length).toBeGreaterThan(1))
  })

  it('tras reconocer, el foco pasa a la siguiente alerta del vehículo', async () => {
    conPermisos('RECONOCER_ALERTAS')
    pantalla()
    await desplegar('PBA-0091')
    const boton = screen.getByRole('button', {
      name: 'Reconocer Exceso de velocidad de PBA-0091',
    })
    act(() => boton.focus())

    fireEvent.click(boton)

    const lista = screen.getByRole('list', { name: 'Alertas de PBA-0091' })
    await waitFor(() => expect(within(lista).getAllByRole('listitem')[1]).toHaveFocus())
  })

  it('reconoce todas las pendientes de un vehículo', async () => {
    conPermisos('RECONOCER_ALERTAS')
    pantalla()
    await desplegar('PBA-0091')

    fireEvent.click(screen.getByRole('button', { name: 'Reconocer las 2 de PBA-0091' }))

    expect(await screen.findByText('2 alertas reconocidas')).toBeInTheDocument()
    expect(reconocidos).toEqual([['a1', 'a2']])
  })

  it('reconoce las seleccionadas y cuenta las que ya no estaban pendientes', async () => {
    conPermisos('RECONOCER_ALERTAS')
    omitidas = ['b1']
    pantalla()
    await screen.findByText('PBA-0091')
    const boton = screen.getByRole('button', { name: 'Reconocer seleccionadas' })
    expect(boton).toBeDisabled()

    fireEvent.click(casilla('Seleccionar PBA-0091'))
    expect(casilla('Seleccionar toda la página')).toBePartiallyChecked()
    fireEvent.click(casilla('Seleccionar toda la página'))
    expect(casilla('Seleccionar GYE-1234')).toBeChecked()
    expect(screen.getByText('2 vehículos seleccionados · 3 sin reconocer')).toBeInTheDocument()
    fireEvent.click(boton)

    expect(
      await screen.findByText('2 alertas reconocidas; 1 ya no estaba pendiente'),
    ).toBeInTheDocument()
    expect(reconocidos).toEqual([['a1', 'a2', 'b1']])
  })

  it('más de 200 seleccionadas salen en varias peticiones', async () => {
    conPermisos('RECONOCER_ALERTAS')
    filas = [
      vehiculo(
        'v1',
        'PBA-0091',
        Array.from({ length: 230 }, (_, i) => alerta(`m${i}`)),
      ),
    ]
    pantalla()
    await screen.findByText('PBA-0091')

    fireEvent.click(casilla('Seleccionar PBA-0091'))
    fireEvent.click(screen.getByRole('button', { name: 'Reconocer seleccionadas' }))

    expect(await screen.findByText('230 alertas reconocidas')).toBeInTheDocument()
    expect(reconocidos.map((l) => l.length)).toEqual([200, 30])
  })

  it('cambiar de filtros limpia la selección', async () => {
    conPermisos('RECONOCER_ALERTAS')
    pantalla()
    await screen.findByText('PBA-0091')
    fireEvent.click(casilla('Seleccionar PBA-0091'))

    elegir('Gravedad', 'MEDIUM')
    await waitFor(() => expect(casilla('Seleccionar PBA-0091')).not.toBeChecked())
    elegir('Gravedad', '')

    // De vuelta a la vista de antes, la marca no reaparece.
    expect(casilla('Seleccionar PBA-0091')).not.toBeChecked()
  })

  it('un refresco conserva lo expandido y la selección que sigue en pantalla', async () => {
    conPermisos('RECONOCER_ALERTAS')
    const { client } = pantalla()
    await desplegar('PBA-0091')
    fireEvent.click(casilla('Seleccionar PBA-0091'))
    fireEvent.click(casilla('Seleccionar GYE-1234'))

    filas = [uno()]
    await act(() => client.refetchQueries({ queryKey: ['bandeja'] }))

    await waitFor(() => expect(screen.queryByText('GYE-1234')).toBeNull())
    expect(resumen('PBA-0091')).toHaveAttribute('aria-expanded', 'true')
    expect(casilla('Seleccionar PBA-0091')).toBeChecked()
    expect(screen.getByText('1 vehículo seleccionado · 2 sin reconocer')).toBeInTheDocument()

    // Si el vehículo vuelve, no vuelve marcado.
    filas = [uno(), dos()]
    await act(() => client.refetchQueries({ queryKey: ['bandeja'] }))
    await screen.findByText('GYE-1234')
    expect(casilla('Seleccionar GYE-1234')).not.toBeChecked()
  })

  it('se refresca sola cada 60 segundos', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    conPermisos()
    pantalla()
    await screen.findByText('PBA-0091')
    expect(consultas()).toHaveLength(1)

    await act(() => vi.advanceTimersByTimeAsync(60_000))

    expect(consultas()).toHaveLength(2)
  })

  const placas = () =>
    within(screen.getByRole('list', { name: 'Vehículos con alertas' }))
      .getAllByText(/^[A-Z]{3}-\d{4}$/)
      .map((e) => e.textContent)
  const zona = () => screen.getByRole('list', { name: 'Vehículos con alertas' }).parentElement!
  const tres = () => vehiculo('v3', 'ABC-0003', [alerta('c1', { vehicleId: 'v3' })])
  const refrescar = async (client: QueryClient, nuevas: VehiculoEnBandeja[]) => {
    filas = nuevas
    await act(() => client.refetchQueries({ queryKey: ['bandeja'] }))
  }
  const actualizar = () => screen.queryByRole('button', { name: 'Actualizar lista' })

  it('con el puntero dentro no cambia de orden ni de filas hasta aplicar', async () => {
    conPermisos()
    const { client } = pantalla()
    await screen.findByText('PBA-0091')
    fireEvent.pointerEnter(zona(), { pointerType: 'mouse' })

    await refrescar(client, [tres(), dos()])

    await waitFor(() => expect(actualizar()).toBeInTheDocument())
    expect(placas()).toEqual(['PBA-0091', 'GYE-1234'])
    fireEvent.click(actualizar()!)
    expect(placas()).toEqual(['ABC-0003', 'GYE-1234'])
    expect(actualizar()).toBeNull()
    expect(screen.getByRole('list', { name: 'Vehículos con alertas' })).toHaveFocus()
  })

  it('con el foco dentro tampoco, y al sacarlo se pone al día', async () => {
    conPermisos()
    const { client } = pantalla()
    await screen.findByText('PBA-0091')
    act(() => resumen('PBA-0091').focus())

    await refrescar(client, [dos(), uno()])
    await waitFor(() => expect(actualizar()).toBeInTheDocument())
    expect(placas()).toEqual(['PBA-0091', 'GYE-1234'])

    act(() => screen.getByLabelText('Buscar por placa').focus())
    expect(placas()).toEqual(['GYE-1234', 'PBA-0091'])
  })

  it('lo reconocido se refleja al momento aunque el filtro ya no lo traiga', async () => {
    conPermisos('RECONOCER_ALERTAS')
    pantalla('/alertas?estado=ACTIVE')
    await desplegar('PBA-0091')
    fireEvent.pointerEnter(zona(), { pointerType: 'mouse' })
    filas = [dos()]

    fireEvent.click(screen.getByRole('button', { name: 'Reconocer las 2 de PBA-0091' }))

    expect(await screen.findByText('2 alertas reconocidas')).toBeInTheDocument()
    expect(placas()).toEqual(['PBA-0091', 'GYE-1234'])
    expect(screen.queryByRole('button', { name: /^Reconocer .+ de PBA-0091/ })).toBeNull()
    expect(casilla('Seleccionar PBA-0091')).toBeDisabled()
  })

  it('las alertas que llegan después de marcar no se reconocen con las seleccionadas', async () => {
    conPermisos('RECONOCER_ALERTAS')
    const { client } = pantalla()
    await screen.findByText('PBA-0091')
    fireEvent.click(casilla('Seleccionar GYE-1234'))

    const conOtra = vehiculo('v2', 'GYE-1234', [
      alerta('b1', { vehicleId: 'v2' }),
      alerta('b2', { vehicleId: 'v2', type: 'NO_SIGNAL' }),
    ])
    await refrescar(client, [uno(), conOtra])
    await waitFor(() => expect(resumen('GYE-1234')).toHaveTextContent('2 sin reconocer'))
    expect(screen.getByText('1 vehículo seleccionado · 1 sin reconocer')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Reconocer seleccionadas' }))
    await screen.findByText('1 alerta reconocida')
    expect(reconocidos).toEqual([['b1']])
  })

  it('sin permiso no hay casillas ni botones de reconocer', async () => {
    conPermisos()
    pantalla()
    await desplegar('PBA-0091')

    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.queryByRole('button', { name: /Reconocer/ })).toBeNull()
  })

  it('sin alertas dice que todo está en orden', async () => {
    conPermisos()
    filas = []
    pantalla()

    expect(await screen.findByText('Todo en orden')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Limpiar filtros' })).toBeNull()
  })

  it('sin resultados con filtros ofrece quitarlos', async () => {
    conPermisos()
    filas = []
    const { router } = pantalla('/alertas?gravedad=LOW&placa=ZZZ')

    fireEvent.click(await screen.findByRole('button', { name: 'Limpiar filtros' }))

    await waitFor(() => expect(router.state.location.search).toBe(''))
    expect(screen.getByLabelText('Buscar por placa')).toHaveValue('')
    expect(await screen.findByText('Todo en orden')).toBeInTheDocument()
  })

  it('muestra el error y permite reintentar', async () => {
    conPermisos()
    fetchMock.mockResolvedValueOnce(respuestaJson({ detail: 'Sin acceso a alertas' }, 403))
    pantalla()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos cargar las alertas. Sin acceso a alertas',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByText('PBA-0091')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
