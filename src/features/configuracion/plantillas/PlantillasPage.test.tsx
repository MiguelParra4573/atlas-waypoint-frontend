import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { ToastProvider } from '../../../shared/ui/Toast'
import { SeccionContext } from '../seccionActual'
import { PlantillasPage } from './PlantillasPage'

const PLANTILLAS = [
  { id: 't1', name: 'Mañana', startTime: '08:00', endTime: '12:00', active: true },
  { id: 't2', name: 'Vieja', startTime: '01:00', endTime: '02:00', active: false },
]
const lista = () =>
  respuestaJson({ items: PLANTILLAS, page: 0, size: 200, total: PLANTILLAS.length })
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
              etiqueta: 'Plantillas de ventana',
              grupo: 'Operación',
              permiso: 'GESTIONAR_ENTREGAS',
            }}
          >
            <PlantillasPage />
          </SeccionContext>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('PlantillasPage', () => {
  beforeEach(() => vi.stubGlobal('fetch', fetchMock))
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('lista las activas con su horario y permite ver las inactivas', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(lista()))
    pantalla()

    const fila = within(await screen.findByRole('row', { name: /Mañana/ }))
    expect(fila.getByText('08:00 – 12:00')).toBeInTheDocument()
    expect(screen.queryByText('Vieja')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'inactivos' } })
    expect(screen.getByText('Vieja')).toBeInTheDocument()
  })

  it('bloquea el envío si el fin no es posterior al inicio', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(lista()))
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nueva plantilla' }))
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Tarde' } })
    fireEvent.change(screen.getByLabelText(/Hora de inicio/), { target: { value: '14:00' } })
    const fin = screen.getByLabelText(/Hora de fin/)
    fireEvent.change(fin, { target: { value: '13:00' } })
    fireEvent.blur(fin)

    expect(screen.getByText('La hora de fin debe ser posterior a la de inicio')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Crear plantilla' })).toBeDisabled()
  })

  it('crea una plantilla y muestra el 422 por campo', async () => {
    let intento = 0
    fetchMock.mockImplementation((_u, init) => {
      if (init?.method !== 'POST') return Promise.resolve(lista())
      intento += 1
      return Promise.resolve(
        intento === 1
          ? respuestaJson({ status: 422, detail: 'Nombre repetido', field: 'name' }, 422)
          : respuestaJson(PLANTILLAS[0], 201),
      )
    })
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nueva plantilla' }))
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Mañana' } })
    fireEvent.change(screen.getByLabelText(/Hora de inicio/), { target: { value: '08:00' } })
    fireEvent.change(screen.getByLabelText(/Hora de fin/), { target: { value: '12:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear plantilla' }))
    expect(await screen.findByText('Nombre repetido')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Mañana 2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear plantilla' }))
    await waitFor(() => expect(llamadas('POST')).toHaveLength(2))
    expect(JSON.parse(String(llamadas('POST')[1]![1]!.body))).toEqual({
      name: 'Mañana 2',
      startTime: '08:00',
      endTime: '12:00',
    })
  })

  it('edita con PUT y da de baja o reactiva con PATCH', async () => {
    fetchMock.mockImplementation((_u, init) =>
      Promise.resolve(
        init?.method === 'PUT' || init?.method === 'PATCH' ? respuestaJson(PLANTILLAS[0]) : lista(),
      ),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Mañana' }))
    fireEvent.change(screen.getByLabelText(/Hora de fin/), { target: { value: '13:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(llamadas('PUT')).toHaveLength(1))
    expect(String(llamadas('PUT')[0]![0])).toMatch(/\/delivery-window-templates\/t1$/)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: 'Dar de baja Mañana' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Dar de baja' }),
    )
    await waitFor(() => expect(llamadas('PATCH')).toHaveLength(1))
    expect(JSON.parse(String(llamadas('PATCH')[0]![1]!.body))).toEqual({ active: false })

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'inactivos' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Reactivar Vieja' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Reactivar' }),
    )
    await waitFor(() => expect(llamadas('PATCH')).toHaveLength(2))
    expect(JSON.parse(String(llamadas('PATCH')[1]![1]!.body))).toEqual({ active: true })
  })

  it('el nombre respeta el máximo y debe llevar letras o números', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(respuestaJson({ items: [], page: 0, size: 200, total: 0 })),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nueva plantilla' }))
    const nombre = screen.getByLabelText(/Nombre/)
    expect(nombre).toHaveAttribute('maxlength', '120')
    fireEvent.change(nombre, { target: { value: '---' } })
    fireEvent.blur(nombre)

    expect(screen.getByText('El nombre debe incluir alguna letra o número')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Crear plantilla' })).toBeDisabled()
  })
})
