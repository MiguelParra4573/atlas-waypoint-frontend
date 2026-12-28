import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { ToastProvider } from '../../../shared/ui/Toast'
import { SeccionContext } from '../seccionActual'
import { instanteQuito, textoDetalle } from './auditoriaApi'
import { AuditoriaPage } from './AuditoriaPage'

const ENTRADAS = [
  {
    id: 'a1',
    actorId: 'u1',
    actorEmail: 'ana@x.com',
    action: 'CREAR',
    entityType: 'vehicles',
    entityId: 'v1',
    httpMethod: 'POST',
    path: '/vehicles',
    status: 201,
    at: '2026-12-22T15:00:00Z',
    detail: { plate: 'PBA-1234' },
  },
  {
    id: 'a2',
    actorId: null,
    actorEmail: null,
    action: 'EXTRA_RARA',
    entityType: 'gps-devices',
    entityId: null,
    httpMethod: 'POST',
    path: '/gps-devices',
    status: 200,
    at: '2026-12-22T16:00:00Z',
    detail: null,
  },
]
const USUARIOS = [{ id: 'u1', email: 'ana@x.com', fullName: 'Ana', role: 'ADMIN', active: true }]

const urls = () => fetchMock.mock.calls.map(([u]) => String(u)).filter((u) => u.includes('/audit'))

function pantalla() {
  render(
    <MemoryRouter>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ToastProvider>
          <SeccionContext
            value={{ etiqueta: 'Auditoría', grupo: 'Acceso', permiso: 'GESTIONAR_USUARIOS' }}
          >
            <AuditoriaPage />
          </SeccionContext>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('AuditoriaPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation((url) =>
      Promise.resolve(
        String(url).includes('/users')
          ? respuestaJson({ items: USUARIOS, page: 0, size: 200, total: 1 })
          : respuestaJson({ items: ENTRADAS, page: 0, size: 50, total: 120 }),
      ),
    )
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('muestra acciones y entidades en español y el detalle como texto', async () => {
    pantalla()

    const fila = within(await screen.findByRole('row', { name: /ana@x.com/ }))
    expect(fila.getByText('Crear')).toBeInTheDocument()
    expect(fila.getByText('Vehículos')).toBeInTheDocument()
    expect(fila.getByText('PBA-1234')).toBeInTheDocument()
    expect(screen.queryByText(/\{"plate"/)).toBeNull()
    expect(screen.getByText('Extra rara')).toBeInTheDocument()
    expect(
      within(screen.getByRole('row', { name: /Extra rara/ })).getByText('Dispositivos GPS'),
    ).toBeInTheDocument()
    expect(screen.getByText('Sistema')).toBeInTheDocument()
  })

  it('el reconocimiento en lote sale en español aunque no traiga entidad concreta', async () => {
    const lote = {
      ...ENTRADAS[1],
      id: 'a3',
      action: 'RECONOCER',
      entityType: 'alerts',
      path: '/alerts/acknowledge',
    }
    fetchMock.mockImplementation((url) =>
      Promise.resolve(
        String(url).includes('/users')
          ? respuestaJson({ items: USUARIOS, page: 0, size: 200, total: 1 })
          : respuestaJson({ items: [lote], page: 0, size: 50, total: 1 }),
      ),
    )
    pantalla()

    const fila = within(await screen.findByRole('row', { name: /Reconocer/ }))
    expect(fila.getByText('Alertas')).toBeInTheDocument()
    expect(fila.getByText('POST /alerts/acknowledge · 200')).toBeInTheDocument()
    expect(fila.getByText('—')).toBeInTheDocument()
    expect(
      within(screen.getByLabelText('Entidad')).getByRole('option', { name: 'Alertas' }),
    ).toHaveValue('alerts')
  })

  it('filtra por entidad, actor y rango en hora de Quito, y pagina', async () => {
    pantalla()
    await screen.findByText('Crear')

    fireEvent.change(screen.getByLabelText('Entidad'), { target: { value: 'vehicles' } })
    fireEvent.click(screen.getByRole('button', { name: 'Más filtros' }))
    fireEvent.click(screen.getByRole('combobox', { name: 'Actor' }))
    fireEvent.click(await screen.findByRole('option', { name: /^Ana/ }))
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-01' } })
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-12-02' } })

    await waitFor(() => {
      const u = new URL(urls().at(-1)!, 'http://x')
      expect(u.searchParams.get('entityType')).toBe('vehicles')
      expect(u.searchParams.get('actorId')).toBe('u1')
      expect(u.searchParams.get('desde')).toBe('2026-12-01T05:00:00.000Z')
      expect(u.searchParams.get('hasta')).toBe('2026-12-03T04:59:59.999Z')
    })

    const siguiente = screen.getByRole('button', { name: 'Siguiente' })
    await waitFor(() => expect(siguiente).toHaveAttribute('aria-disabled', 'false'))
    fireEvent.click(siguiente)
    await waitFor(() => expect(urls().at(-1)).toContain('page=1&size=10'))
  })

  it('ofrece filtrar por feriados', async () => {
    pantalla()
    await screen.findByText('Crear')

    expect(screen.getByRole('option', { name: 'Feriados' })).toHaveValue('holidays')
  })

  it('rango invertido muestra error y no consulta', async () => {
    pantalla()
    await screen.findByText('Crear')
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-10' } })
    const antes = urls().length
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-12-01' } })

    expect(await screen.findByText('La fecha final es anterior a la inicial.')).toBeInTheDocument()
    expect(urls()).toHaveLength(antes)
  })

  it('helpers: instante de Quito y texto del detalle', () => {
    expect(instanteQuito('2026-01-05', false)).toBe('2026-01-05T05:00:00.000Z')
    expect(textoDetalle(null)).toBe('—')
    expect(textoDetalle('hola')).toBe('hola')
  })
})
