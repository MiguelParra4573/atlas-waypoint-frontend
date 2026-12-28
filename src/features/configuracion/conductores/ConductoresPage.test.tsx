import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { ToastProvider } from '../../../shared/ui/Toast'
import { SeccionContext } from '../seccionActual'
import { ConductoresPage } from './ConductoresPage'

const cond = (
  id: string,
  fullName: string,
  active = true,
  document: string | null = '1710034065',
) => ({
  id,
  fullName,
  document,
  active,
})
const pagina = (items: unknown[]) => ({ items, page: 0, size: 200, total: items.length })
const VEHICULOS = [
  { id: 'v1', plate: 'PBA-1234', type: 'Furgoneta', capacityKg: 1000, status: 'IDLE' },
  { id: 'v2', plate: 'PCD-5678', type: 'Camión', capacityKg: 5000, status: 'MAINTENANCE' },
]
const CONDUCTORES = [
  { ...cond('1', 'Ana Pérez'), vehicleId: 'v1', plate: 'PBA-1234' },
  { ...cond('2', 'Luis Mora', false, null), vehicleId: null, plate: null },
]

/** Enruta por método y ruta; `extra` responde lo que no sean las dos listas. */
function enrutar(extra: (metodo: string, ruta: string) => Response | undefined = () => undefined) {
  fetchMock.mockImplementation((url, init) => {
    const metodo = init?.method ?? 'GET'
    const ruta = String(url).replace(/^https?:\/\/[^/]+/, '')
    const respuesta = extra(metodo, ruta)
    if (respuesta) return Promise.resolve(respuesta)
    if (ruta.startsWith('/vehicles')) return Promise.resolve(respuestaJson(pagina(VEHICULOS)))
    return Promise.resolve(respuestaJson(pagina(CONDUCTORES)))
  })
}

function llamadas() {
  return fetchMock.mock.calls.map(
    ([url, init]) => `${init?.method ?? 'GET'} ${String(url).replace(/^https?:\/\/[^/]+/, '')}`,
  )
}

function pantalla() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <ToastProvider>
          <SeccionContext
            value={{ etiqueta: 'Conductores', grupo: 'Flota', permiso: 'GESTIONAR_FLOTA' }}
          >
            <ConductoresPage />
          </SeccionContext>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('ConductoresPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('lista los conductores y filtra por activos e inactivos con conteo', async () => {
    enrutar()
    pantalla()
    expect(await screen.findByText('Ana Pérez')).toBeInTheDocument()
    expect(screen.getByText('2 conductores')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'inactivos' } })
    expect(screen.getByText('Luis Mora')).toBeInTheDocument()
    expect(screen.queryByText('Ana Pérez')).toBeNull()
    expect(screen.getByRole('button', { name: 'Reactivar Luis Mora' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Asignar vehículo a Luis/ })).toBeNull()
  })

  it('crear muestra el error 422 en el campo del documento', async () => {
    enrutar((metodo) =>
      metodo === 'POST'
        ? respuestaJson(
            {
              title: 'Unprocessable',
              status: 422,
              detail: 'Documento repetido',
              field: 'document',
            },
            422,
          )
        : undefined,
    )
    pantalla()
    await screen.findByText('Ana Pérez')
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo conductor' }))
    fireEvent.change(screen.getByLabelText(/Nombre completo/), { target: { value: 'Rosa Vega' } })
    fireEvent.change(screen.getByLabelText('Documento'), { target: { value: '1710034065' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Documento repetido')).toBeInTheDocument()
    expect(screen.getByLabelText('Documento')).toHaveAttribute('aria-invalid', 'true')
  })

  it('cédula inválida: error en línea y Guardar deshabilitado', async () => {
    enrutar()
    pantalla()
    await screen.findByText('Ana Pérez')
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo conductor' }))
    fireEvent.change(screen.getByLabelText(/Nombre completo/), { target: { value: 'Rosa Vega' } })
    const documento = screen.getByLabelText('Documento')
    fireEvent.change(documento, { target: { value: '1710034066' } })
    fireEvent.blur(documento)
    expect(screen.getByText(/Cédula inválida/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    fireEvent.change(documento, { target: { value: '1710034065' } })
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  })

  it('editar envía PUT con nombre y documento', async () => {
    enrutar((metodo) => (metodo === 'PUT' ? respuestaJson(cond('1', 'Ana Pérez Ruiz')) : undefined))
    pantalla()
    await screen.findByText('Ana Pérez')
    fireEvent.click(screen.getByRole('button', { name: 'Editar Ana Pérez' }))
    fireEvent.change(screen.getByLabelText(/Nombre completo/), {
      target: { value: 'Ana Pérez Ruiz' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Conductor Ana Pérez Ruiz actualizado')).toBeInTheDocument()
    const put = fetchMock.mock.calls.find(([, i]) => i?.method === 'PUT')
    expect(JSON.parse(String(put?.[1]?.body))).toEqual({
      fullName: 'Ana Pérez Ruiz',
      document: '1710034065',
    })
  })

  it('desactivar pide confirmación y llama a deactivate', async () => {
    enrutar((metodo) =>
      metodo === 'POST' ? respuestaJson(cond('1', 'Ana Pérez', false)) : undefined,
    )
    pantalla()
    await screen.findByText('Ana Pérez')
    fireEvent.click(screen.getByRole('button', { name: 'Desactivar Ana Pérez' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Desactivar' }),
    )
    expect(await screen.findByText('Conductor Ana Pérez desactivado')).toBeInTheDocument()
    expect(
      llamadas().some((l) => l.startsWith('POST') && l.endsWith('/drivers/1/deactivate')),
    ).toBe(true)
  })

  it('muestra la placa del vehículo asignado en su columna', async () => {
    enrutar()
    pantalla()
    const fila = (await screen.findByText('Ana Pérez')).closest('tr')
    expect(fila).not.toBeNull()
    expect(within(fila as HTMLElement).getByText('PBA-1234')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Vehículo' })).toBeInTheDocument()
  })

  it('asignar vehículo ofrece solo los operativos y llama a PUT /drivers/{id}/vehicle', async () => {
    enrutar((metodo) => (metodo === 'PUT' ? respuestaJson({ id: 'a1' }) : undefined))
    pantalla()
    await screen.findByText('Ana Pérez')
    fireEvent.click(screen.getByRole('button', { name: 'Asignar vehículo a Ana Pérez' }))
    fireEvent.click(
      await within(screen.getByRole('dialog')).findByRole('combobox', { name: /^Vehículo/ }),
    )
    const opcion = await screen.findByRole('option', { name: /PBA-1234/ })
    expect(screen.queryByRole('option', { name: /PCD-5678/ })).toBeNull()
    fireEvent.click(opcion)
    fireEvent.click(screen.getByRole('button', { name: 'Asignar' }))
    expect(await screen.findByText('PBA-1234 asignado a Ana Pérez')).toBeInTheDocument()
    const put = fetchMock.mock.calls.find(([, i]) => i?.method === 'PUT')
    expect(JSON.parse(String(put?.[1]?.body))).toEqual({ vehicleId: 'v1' })
  })

  it('un 409 al asignar se muestra en el panel', async () => {
    enrutar((metodo) =>
      metodo === 'PUT'
        ? respuestaJson(
            { title: 'Conflicto', status: 409, detail: 'El conductor está inactivo' },
            409,
          )
        : undefined,
    )
    pantalla()
    await screen.findByText('Ana Pérez')
    fireEvent.click(screen.getByRole('button', { name: 'Asignar vehículo a Ana Pérez' }))
    fireEvent.click(
      await within(screen.getByRole('dialog')).findByRole('combobox', { name: /^Vehículo/ }),
    )
    fireEvent.click(await screen.findByRole('option', { name: /PBA-1234/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Asignar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('El conductor está inactivo')
  })

  it('liberar confirma y llama a release', async () => {
    enrutar((metodo) => (metodo === 'POST' ? respuestaJson({ id: 'a1' }) : undefined))
    pantalla()
    await screen.findByText('Ana Pérez')
    fireEvent.click(screen.getByRole('button', { name: 'Liberar vehículo de Ana Pérez' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Liberar' }),
    )
    expect(await screen.findByText('Vehículo liberado de Ana Pérez')).toBeInTheDocument()
    expect(llamadas().some((l) => l.endsWith('/drivers/1/release'))).toBe(true)
  })

  it('el nombre solo admite letras y el documento solo 10 dígitos', async () => {
    enrutar((metodo) => (metodo === 'POST' ? respuestaJson(cond('9', 'José Ñúñez')) : undefined))
    pantalla()
    await screen.findByText('Ana Pérez')
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo conductor' }))
    const nombre = screen.getByLabelText(/Nombre completo/)
    const documento = screen.getByLabelText('Documento')
    fireEvent.change(nombre, { target: { value: 'José2 Ñúñez!!' } })
    fireEvent.change(documento, { target: { value: '171003406-5 999' } })
    expect(nombre).toHaveValue('José Ñúñez')
    expect(nombre).toHaveAttribute('maxlength', '120')
    expect(documento).toHaveValue('1710034065')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'POST')).toBe(true),
    )
    const post = fetchMock.mock.calls.find(([, i]) => i?.method === 'POST')
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      fullName: 'José Ñúñez',
      document: '1710034065',
    })
  })
})
