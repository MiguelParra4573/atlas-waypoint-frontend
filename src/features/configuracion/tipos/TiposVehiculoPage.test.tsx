import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { ToastProvider } from '../../../shared/ui/Toast'
import { SeccionContext } from '../seccionActual'
import { TiposVehiculoPage } from './TiposVehiculoPage'

const TIPOS = [
  { code: 'CAMION', name: 'Camión', active: true },
  { code: 'TRICICLO', name: 'Triciclo', active: false },
]
const lista = () => respuestaJson({ items: TIPOS, page: 0, size: 200, total: TIPOS.length })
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
            value={{ etiqueta: 'Tipos de vehículo', grupo: 'Flota', permiso: 'GESTIONAR_FLOTA' }}
          >
            <TiposVehiculoPage />
          </SeccionContext>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('TiposVehiculoPage', () => {
  beforeEach(() => vi.stubGlobal('fetch', fetchMock))
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('lista los activos y permite ver los inactivos', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(lista()))
    pantalla()

    expect(await screen.findByText('Camión')).toBeInTheDocument()
    expect(screen.queryByText('Triciclo')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'inactivos' } })
    expect(screen.getByText('Triciclo')).toBeInTheDocument()
  })

  it('el código se pasa a mayúsculas, se valida y se envía al crear', async () => {
    fetchMock.mockImplementation((_u, init) =>
      Promise.resolve(
        init?.method === 'POST'
          ? respuestaJson({ code: 'BUS_1', name: 'Bus', active: true }, 201)
          : lista(),
      ),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo tipo' }))
    const codigo = screen.getByLabelText(/Código/)
    fireEvent.change(codigo, { target: { value: 'b' } })
    fireEvent.blur(codigo)
    expect(codigo).toHaveValue('B')
    expect(screen.getByText(/Código inválido/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Crear tipo' })).toBeDisabled()
    fireEvent.change(codigo, { target: { value: 'bus_1' } })
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Bus' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear tipo' }))

    await waitFor(() => expect(llamadas('POST')).toHaveLength(1))
    expect(JSON.parse(String(llamadas('POST')[0]![1]!.body))).toEqual({
      code: 'BUS_1',
      name: 'Bus',
    })
  })

  it('un 409 por código repetido se muestra en el campo', async () => {
    fetchMock.mockImplementation((_u, init) =>
      Promise.resolve(
        init?.method === 'POST'
          ? respuestaJson({ status: 409, detail: 'El código ya existe' }, 409)
          : lista(),
      ),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo tipo' }))
    fireEvent.change(screen.getByLabelText(/Código/), { target: { value: 'CAMION' } })
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Otro' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear tipo' }))

    expect(await screen.findByText('El código ya existe')).toBeInTheDocument()
  })

  it('edita el nombre con PUT; el código queda fijo', async () => {
    fetchMock.mockImplementation((_u, init) =>
      Promise.resolve(init?.method === 'PUT' ? respuestaJson(TIPOS[0]) : lista()),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Camión' }))
    expect(screen.getByLabelText(/Código/)).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Camión grande' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => expect(llamadas('PUT')).toHaveLength(1))
    expect(String(llamadas('PUT')[0]![0])).toMatch(/\/vehicle-types\/CAMION$/)
    expect(JSON.parse(String(llamadas('PUT')[0]![1]!.body))).toEqual({ name: 'Camión grande' })
  })

  it('la baja con vehículos activos (409) explica el motivo y no cambia nada', async () => {
    fetchMock.mockImplementation((_u, init) =>
      Promise.resolve(
        init?.method === 'PATCH'
          ? respuestaJson({ status: 409, detail: 'Hay vehículos que usan el tipo' }, 409)
          : lista(),
      ),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Dar de baja Camión' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Dar de baja' }),
    )

    const dialogo = await screen.findByRole('alertdialog', { name: 'No se puede dar de baja' })
    expect(within(dialogo).getByText('Hay vehículos que usan el tipo')).toBeInTheDocument()
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Entendido' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('reactiva un tipo con PATCH', async () => {
    fetchMock.mockImplementation((_u, init) =>
      Promise.resolve(
        init?.method === 'PATCH' ? respuestaJson({ ...TIPOS[1], active: true }) : lista(),
      ),
    )
    pantalla()
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'inactivos' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Reactivar Triciclo' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Reactivar' }),
    )

    await waitFor(() => expect(llamadas('PATCH')).toHaveLength(1))
    expect(String(llamadas('PATCH')[0]![0])).toMatch(/\/vehicle-types\/TRICICLO$/)
    expect(JSON.parse(String(llamadas('PATCH')[0]![1]!.body))).toEqual({ active: true })
  })

  it('el código descarta lo que no admite y respeta el máximo', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(lista()))
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo tipo' }))
    const codigo = screen.getByLabelText(/Código/)
    fireEvent.change(codigo, { target: { value: 'bus-eléctrico 1' } })
    expect(codigo).toHaveValue('BUSELCTRICO1')
    fireEvent.change(codigo, { target: { value: 'x'.repeat(30) } })
    expect(codigo).toHaveValue('X'.repeat(20))
    expect(screen.getByLabelText(/Nombre/)).toHaveAttribute('maxlength', '120')
  })
})
