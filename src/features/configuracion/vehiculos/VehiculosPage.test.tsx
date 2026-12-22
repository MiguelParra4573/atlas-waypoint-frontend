import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { ToastProvider } from '../../../shared/ui/Toast'
import { SeccionContext } from '../seccionActual'
import { VehiculosPage } from './VehiculosPage'

const veh = (id: string, plate: string, status = 'IDLE', capacityKg: number | null = 1000) => ({
  id,
  plate,
  type: 'Furgoneta',
  capacityKg,
  status,
})
const pagina = (items: unknown[]) => ({ items, page: 0, size: 200, total: items.length })

function pantalla() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <SeccionContext
          value={{ etiqueta: 'Vehículos', grupo: 'Flota', permiso: 'GESTIONAR_FLOTA' }}
        >
          <VehiculosPage />
        </SeccionContext>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

function metodos() {
  return fetchMock.mock.calls.map(([url, init]) => `${init?.method ?? 'GET'} ${String(url)}`)
}

const LISTA = [
  veh('1', 'PBA-1234'),
  veh('2', 'PCD-5678', 'ACTIVE'),
  veh('3', 'GHI-0001', 'DECOMMISSIONED', null),
]

describe('VehiculosPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('lista los vehículos con estado, conteos y filtros', async () => {
    fetchMock.mockResolvedValue(respuestaJson(pagina(LISTA)))
    pantalla()
    expect(await screen.findByText('PBA-1234')).toBeInTheDocument()
    expect(screen.getByText('3 vehículos')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^De baja/ }))
    expect(screen.getByText('GHI-0001')).toBeInTheDocument()
    expect(screen.queryByText('PBA-1234')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /^Todos/ }))
    fireEvent.change(screen.getByLabelText('Buscar por placa'), { target: { value: 'pcd' } })
    expect(screen.getByText('PCD-5678')).toBeInTheDocument()
    expect(screen.queryByText('PBA-1234')).toBeNull()
  })

  it('crear muestra el error 422 en el campo de la placa', async () => {
    fetchMock.mockImplementation((_url, init) =>
      Promise.resolve(
        init?.method === 'POST'
          ? respuestaJson(
              { title: 'Unprocessable', status: 422, detail: 'La placa ya existe', field: 'plate' },
              422,
            )
          : respuestaJson(pagina(LISTA)),
      ),
    )
    pantalla()
    await screen.findByText('PBA-1234')
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo vehículo' }))
    fireEvent.change(screen.getByLabelText(/Placa/), { target: { value: 'PBA-1234' } })
    fireEvent.change(screen.getByLabelText(/Tipo/), { target: { value: 'Camión' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('La placa ya existe')).toBeInTheDocument()
    expect(screen.getByLabelText(/Placa/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('placa inválida: error en línea tras el blur y Guardar deshabilitado', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(respuestaJson(pagina(LISTA))))
    pantalla()
    await screen.findByText('PBA-1234')
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo vehículo' }))
    const placa = screen.getByLabelText(/Placa/)
    fireEvent.change(placa, { target: { value: 'dbc-123' } })
    expect(placa).toHaveValue('DBC-123')
    expect(screen.queryByText(/Placa inválida/)).toBeNull()
    fireEvent.blur(placa)
    expect(screen.getByText(/Placa inválida: formato ABC-1234/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    fireEvent.change(placa, { target: { value: 'pba-123' } })
    fireEvent.change(screen.getByLabelText(/Tipo/), { target: { value: 'Moto' } })
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  })

  it('crear un vehículo lo envía, cierra el panel y avisa', async () => {
    fetchMock.mockImplementation((_url, init) =>
      Promise.resolve(
        init?.method === 'POST'
          ? respuestaJson(veh('9', 'XYZ-9999'), 201)
          : respuestaJson(pagina(LISTA)),
      ),
    )
    pantalla()
    await screen.findByText('PBA-1234')
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo vehículo' }))
    fireEvent.change(screen.getByLabelText(/Placa/), { target: { value: 'XYZ-9999' } })
    fireEvent.change(screen.getByLabelText(/Tipo/), { target: { value: 'Moto' } })
    fireEvent.change(screen.getByLabelText(/Capacidad/), { target: { value: '80' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Vehículo XYZ-9999 creado')).toBeInTheDocument()
    const post = fetchMock.mock.calls.find(([, i]) => i?.method === 'POST')
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      plate: 'XYZ-9999',
      type: 'Moto',
      capacityKg: 80,
    })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('editar envía PUT y, con estado distinto, PATCH', async () => {
    fetchMock.mockImplementation((_url, init) =>
      Promise.resolve(
        init?.method === 'PUT' || init?.method === 'PATCH'
          ? respuestaJson(veh('1', 'PBA-1234', 'MAINTENANCE'))
          : respuestaJson(pagina(LISTA)),
      ),
    )
    pantalla()
    await screen.findByText('PBA-1234')
    fireEvent.click(screen.getByRole('button', { name: 'Editar PBA-1234' }))
    expect(screen.getByLabelText(/Placa/)).toBeDisabled()
    const estado = screen.getByLabelText('Estado')
    // Desde Disponible solo se ofrecen Activo y Mantenimiento.
    expect(
      within(estado)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Disponible', 'Activo', 'Mantenimiento'])
    fireEvent.change(screen.getByLabelText(/Tipo/), { target: { value: 'Camión' } })
    fireEvent.change(estado, { target: { value: 'MAINTENANCE' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Vehículo PBA-1234 actualizado')).toBeInTheDocument()
    expect(metodos().some((m) => m.startsWith('PUT ') && m.endsWith('/vehicles/1'))).toBe(true)
    expect(metodos().some((m) => m.startsWith('PATCH ') && m.endsWith('/vehicles/1/status'))).toBe(
      true,
    )
  })

  it('dar de baja pide confirmación y llama a decommission', async () => {
    fetchMock.mockImplementation((_url, init) =>
      Promise.resolve(
        init?.method === 'POST'
          ? respuestaJson(veh('1', 'PBA-1234', 'DECOMMISSIONED'))
          : respuestaJson(pagina(LISTA)),
      ),
    )
    pantalla()
    await screen.findByText('PBA-1234')
    expect(screen.getByRole('button', { name: 'Dar de baja PCD-5678' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Dar de baja PBA-1234' }))
    const dialogo = screen.getByRole('alertdialog')
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Dar de baja' }))
    expect(await screen.findByText('Vehículo PBA-1234 dado de baja')).toBeInTheDocument()
    expect(
      metodos().some((m) => m.startsWith('POST ') && m.endsWith('/vehicles/1/decommission')),
    ).toBe(true)
  })

  it('un error al dar de baja se avisa sin cerrar la sesión', async () => {
    fetchMock.mockImplementation((_url, init) =>
      Promise.resolve(
        init?.method === 'POST'
          ? respuestaJson(
              { title: 'Conflicto', status: 409, detail: 'Tiene entregas en tránsito' },
              409,
            )
          : respuestaJson(pagina(LISTA)),
      ),
    )
    pantalla()
    await screen.findByText('PBA-1234')
    fireEvent.click(screen.getByRole('button', { name: 'Dar de baja PBA-1234' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Dar de baja' }),
    )
    await waitFor(() => expect(screen.getByText('Tiene entregas en tránsito')).toBeInTheDocument())
  })
})
