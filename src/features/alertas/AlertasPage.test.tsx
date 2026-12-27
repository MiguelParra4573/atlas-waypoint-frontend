import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../auth/testing'
import { AlertasPage } from './AlertasPage'

// Las placas salen de otra consulta: se sustituye para no mezclarla con las respuestas de alertas.
vi.mock('../flota/flotaApi', () => ({
  pedirSnapshot: () => Promise.resolve([{ vehicleId: 'veh-a2', plate: 'PBA-1234' }]),
}))

const alerta = (id: string, status = 'ACTIVE') => ({
  id,
  vehicleId: `veh-${id}`,
  deliveryId: null,
  type: 'SPEEDING',
  severity: 'MEDIUM',
  status,
  triggeredAt: '2026-12-21T10:00:00Z',
  lastSeenAt: null,
  acknowledgedBy: null,
  acknowledgedAt: null,
  resolvedAt: null,
})
const pagina = (items: unknown[]) => ({ items, page: 0, size: 20, total: items.length })

function pantalla() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AlertasPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function conPermisos(permisos: string[]) {
  useSessionStore.getState().setAccessToken(jwtDePrueba(permisos))
}

describe('AlertasPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
    useSessionStore.getState().clear()
  })

  it('lista las alertas con enlace al vehículo', async () => {
    conPermisos(['VER_OPERACION'])
    fetchMock.mockResolvedValue(respuestaJson(pagina([alerta('a1')])))
    pantalla()
    const enlace = await screen.findByRole('link', { name: 'Ver vehículo' })
    expect(enlace).toHaveAttribute('href', '/vehiculos/veh-a1')
    expect(screen.getByText('Exceso de velocidad')).toBeInTheDocument()
  })

  it('nombra el vehículo por su placa cuando se conoce', async () => {
    conPermisos(['VER_OPERACION'])
    fetchMock.mockResolvedValue(respuestaJson(pagina([alerta('a2')])))
    pantalla()
    const enlace = await screen.findByRole('link', { name: 'PBA-1234' })
    expect(enlace).toHaveAttribute('href', '/vehiculos/veh-a2')
  })

  it('muestra tipo, severidad y estado en español y cuenta las sin reconocer', async () => {
    conPermisos(['VER_OPERACION'])
    fetchMock.mockResolvedValue(respuestaJson(pagina([alerta('a1'), alerta('a2', 'ACKNOWLEDGED')])))
    pantalla()
    await screen.findAllByText('Exceso de velocidad')
    expect(screen.getAllByText('Media')).toHaveLength(2)
    expect(screen.getByText(/Sin reconocer$/, { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText(/Reconocida$/, { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText('1 sin reconocer en esta página')).toBeInTheDocument()
  })

  it('una alerta de pico y placa se ve con su nombre, no con el código', async () => {
    conPermisos(['VER_OPERACION'])
    fetchMock.mockResolvedValue(respuestaJson(pagina([{ ...alerta('a1'), type: 'PICO_Y_PLACA' }])))
    pantalla()
    expect(await screen.findByText('Pico y placa')).toBeInTheDocument()
    expect(screen.queryByText('PICO_Y_PLACA')).not.toBeInTheDocument()
  })

  it('dos alertas del mismo tipo en un vehículo se ven y se reconocen por separado', async () => {
    conPermisos(['VER_OPERACION', 'RECONOCER_ALERTAS'])
    const zona = (id: string, ruleName: string) => ({
      ...alerta(id),
      vehicleId: 'veh-z',
      type: 'ZONE_ENTRY',
      ruleId: `r-${id}`,
      ruleName,
    })
    fetchMock.mockResolvedValue(respuestaJson(pagina([zona('z1', 'Puerto'), zona('z2', 'Bodega')])))
    pantalla()
    expect(await screen.findByText('Entrada a una zona · Puerto')).toBeInTheDocument()
    expect(screen.getByText('Entrada a una zona · Bodega')).toBeInTheDocument()
    expect(screen.getByText('2 sin reconocer en esta página')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Reconocer' })[1]!)
    await waitFor(() =>
      expect(fetchMock.mock.calls.map(([u]) => String(u))).toContainEqual(
        expect.stringContaining('/alerts/z2/acknowledge'),
      ),
    )
  })

  it('sin permiso no hay botón Reconocer', async () => {
    conPermisos(['VER_OPERACION'])
    fetchMock.mockResolvedValue(respuestaJson(pagina([alerta('a1')])))
    pantalla()
    await screen.findByText('Exceso de velocidad')
    expect(screen.queryByRole('button', { name: 'Reconocer' })).toBeNull()
  })

  it('con permiso el botón solo sale en alertas ACTIVE', async () => {
    conPermisos(['VER_OPERACION', 'RECONOCER_ALERTAS'])
    fetchMock.mockResolvedValue(respuestaJson(pagina([alerta('a1'), alerta('a2', 'ACKNOWLEDGED')])))
    pantalla()
    await screen.findByText('PBA-1234')
    expect(screen.getAllByRole('button', { name: 'Reconocer' })).toHaveLength(1)
  })

  it('reconocer invalida la consulta y refresca', async () => {
    conPermisos(['VER_OPERACION', 'RECONOCER_ALERTAS'])
    fetchMock
      .mockResolvedValueOnce(respuestaJson(pagina([alerta('a1')])))
      .mockResolvedValueOnce(respuestaJson(alerta('a1', 'ACKNOWLEDGED')))
      .mockResolvedValueOnce(respuestaJson(pagina([alerta('a1', 'ACKNOWLEDGED')])))
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Reconocer' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
    expect(fetchMock.mock.calls[1]?.[0]).toBe('http://localhost:8080/alerts/a1/acknowledge')
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe('POST')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Reconocer' })).toBeNull())
  })

  it('un 409 avisa que ya fue reconocida y refresca', async () => {
    conPermisos(['VER_OPERACION', 'RECONOCER_ALERTAS'])
    fetchMock
      .mockResolvedValueOnce(respuestaJson(pagina([alerta('a1')])))
      .mockResolvedValueOnce(respuestaJson({ detail: 'no activa' }, 409))
      .mockResolvedValueOnce(respuestaJson(pagina([])))
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Reconocer' }))
    expect(await screen.findByText('La alerta ya fue reconocida.')).toBeInTheDocument()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
  })

  it('pide al servidor el tamaño y la página elegidos, con el paginador compartido', async () => {
    conPermisos(['VER_OPERACION'])
    fetchMock.mockImplementation(() =>
      Promise.resolve(respuestaJson({ ...pagina([alerta('a1')]), total: 60 })),
    )
    const ultima = () => String(fetchMock.mock.calls.at(-1)?.[0])
    pantalla()

    expect(await screen.findByText('1–10 de 60')).toBeInTheDocument()
    expect(ultima()).toContain('/alerts?page=0&size=10')
    fireEvent.click(screen.getByRole('button', { name: 'Última página' }))
    await waitFor(() => expect(ultima()).toContain('/alerts?page=5&size=10'))
    fireEvent.change(screen.getByLabelText('Filas por página'), { target: { value: '25' } })
    await waitFor(() => expect(ultima()).toContain('/alerts?page=2&size=25'))
    localStorage.clear()
  })

  it('si la página queda fuera de rango pide la última válida', async () => {
    conPermisos(['VER_OPERACION'])
    fetchMock.mockImplementation((url) =>
      Promise.resolve(
        respuestaJson(
          String(url).includes('page=1')
            ? { ...pagina([]), total: 10 }
            : { ...pagina([alerta('a1')]), total: 11 },
        ),
      ),
    )
    pantalla()

    fireEvent.click(await screen.findByRole('button', { name: 'Siguiente' }))

    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2))
    expect(await screen.findByText(/^1–10 de/)).toBeInTheDocument()
    expect(screen.getByText('Exceso de velocidad')).toBeInTheDocument()
  })

  it('muestra vacío y error con el detail', async () => {
    conPermisos(['VER_OPERACION'])
    fetchMock.mockResolvedValueOnce(respuestaJson(pagina([])))
    pantalla()
    expect(await screen.findByText('No hay alertas abiertas.')).toBeInTheDocument()
  })

  it('muestra el detail del ProblemDetail ante un error', async () => {
    conPermisos(['VER_OPERACION'])
    fetchMock.mockResolvedValue(respuestaJson({ detail: 'Sin acceso a alertas' }, 403))
    pantalla()
    expect(await screen.findByText('Sin acceso a alertas')).toBeInTheDocument()
  })
})
