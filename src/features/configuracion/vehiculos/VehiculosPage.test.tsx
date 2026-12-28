import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { ToastProvider } from '../../../shared/ui/Toast'
import { SeccionContext } from '../seccionActual'
import { VehiculosPage } from './VehiculosPage'

const veh = (id: string, plate: string, status = 'IDLE', capacityKg: number | null = 1000) => ({
  id,
  plate,
  type: 'FURGONETA',
  capacityKg,
  status,
})
const TIPOS = [
  { code: 'FURGONETA', name: 'Furgoneta', active: true },
  { code: 'CAMION', name: 'Camión', active: true },
  { code: 'MOTO', name: 'Moto', active: true },
]
const pagina = (items: unknown[]) => ({ items, page: 0, size: 200, total: items.length })

function pantalla() {
  const base = fetchMock.getMockImplementation()
  fetchMock.mockImplementation((url, init) =>
    String(url).includes('/vehicle-types')
      ? Promise.resolve(respuestaJson(pagina(TIPOS)))
      : base!(url, init),
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <ToastProvider>
          <SeccionContext
            value={{ etiqueta: 'Vehículos', grupo: 'Flota', permiso: 'GESTIONAR_FLOTA' }}
          >
            <VehiculosPage />
          </SeccionContext>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

function urls() {
  return fetchMock.mock.calls.map(([url]) => String(url))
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

  it('lista los vehículos y filtra por estado y búsqueda en el servidor', async () => {
    fetchMock.mockResolvedValue(respuestaJson(pagina(LISTA)))
    pantalla()
    expect(await screen.findByText('PBA-1234')).toBeInTheDocument()
    expect(screen.getByText('3 vehículos')).toBeInTheDocument()
    expect(urls()[0]).toContain('/vehicles?page=0&size=10')
    expect(urls()[0]).not.toContain('status=')

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'DECOMMISSIONED' } })
    await waitFor(() => expect(urls().at(-1)).toContain('status=DECOMMISSIONED'))

    fireEvent.change(screen.getByLabelText('Buscar por placa'), { target: { value: ' pcd ' } })
    await waitFor(() => expect(urls().at(-1)).toContain('q=pcd'))
    expect(urls().at(-1)).toContain('page=0')
  })

  it('pagina en el servidor', async () => {
    fetchMock.mockResolvedValue(respuestaJson({ items: LISTA, page: 0, size: 10, total: 60 }))
    pantalla()
    await screen.findByText('PBA-1234')
    expect(screen.getByText('1–10 de 60')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    await waitFor(() => expect(urls().at(-1)).toContain('page=1&size=10'))

    fireEvent.change(screen.getByLabelText('Filas por página'), { target: { value: '50' } })
    await waitFor(() => expect(urls().at(-1)).toContain('page=0&size=50'))
    localStorage.clear()
  })

  it('editar la placa la envía en el PUT; sin cambio no la envía', async () => {
    fetchMock.mockImplementation((_url, init) =>
      Promise.resolve(
        init?.method === 'PUT' ? respuestaJson(veh('1', 'PBA-9999')) : respuestaJson(pagina(LISTA)),
      ),
    )
    pantalla()
    await screen.findByText('PBA-1234')
    fireEvent.click(screen.getByRole('button', { name: 'Editar PBA-1234' }))
    fireEvent.change(screen.getByLabelText(/Placa/), { target: { value: 'pba-9999' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Vehículo PBA-9999 actualizado')).toBeInTheDocument()
    const put = fetchMock.mock.calls.find(([, i]) => i?.method === 'PUT')
    expect(JSON.parse(String(put?.[1]?.body))).toMatchObject({ plate: 'PBA-9999' })

    fireEvent.click(screen.getByRole('button', { name: 'Editar PBA-1234' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() =>
      expect(fetchMock.mock.calls.filter(([, i]) => i?.method === 'PUT')).toHaveLength(2),
    )
    const segundo = fetchMock.mock.calls.filter(([, i]) => i?.method === 'PUT')[1]
    expect(JSON.parse(String(segundo?.[1]?.body))).not.toHaveProperty('plate')
  })

  it('placa repetida (409) se muestra en el campo', async () => {
    fetchMock.mockImplementation((_url, init) =>
      Promise.resolve(
        init?.method === 'PUT'
          ? respuestaJson({ status: 409, detail: 'La placa ya existe' }, 409)
          : respuestaJson(pagina(LISTA)),
      ),
    )
    pantalla()
    await screen.findByText('PBA-1234')
    fireEvent.click(screen.getByRole('button', { name: 'Editar PBA-1234' }))
    fireEvent.change(screen.getByLabelText(/Placa/), { target: { value: 'PCD-5678' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('La placa ya existe')).toBeInTheDocument()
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
    await screen.findByRole('option', { name: 'Camión' })
    fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(/Tipo/), {
      target: { value: 'CAMION' },
    })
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
    await screen.findByRole('option', { name: 'Camión' })
    fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(/Tipo/), {
      target: { value: 'MOTO' },
    })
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
    await screen.findByRole('option', { name: 'Camión' })
    fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(/Tipo/), {
      target: { value: 'MOTO' },
    })
    fireEvent.change(screen.getByLabelText(/Capacidad/), { target: { value: '80' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Vehículo XYZ-9999 creado')).toBeInTheDocument()
    const post = fetchMock.mock.calls.find(([, i]) => i?.method === 'POST')
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      plate: 'XYZ-9999',
      type: 'MOTO',
      capacityKg: 80,
      picoPlacaExemption: null,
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
    const estado = within(screen.getByRole('dialog')).getByLabelText('Estado')
    // Desde Disponible solo se ofrecen Activo y Mantenimiento.
    expect(
      within(estado)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Disponible', 'Activo', 'Mantenimiento'])
    await screen.findByRole('option', { name: 'Camión' })
    fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(/Tipo/), {
      target: { value: 'CAMION' },
    })
    fireEvent.change(estado, { target: { value: 'MAINTENANCE' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Vehículo PBA-1234 actualizado')).toBeInTheDocument()
    expect(metodos().some((m) => m.startsWith('PUT ') && m.endsWith('/vehicles/1'))).toBe(true)
    expect(metodos().some((m) => m.startsWith('PATCH ') && m.endsWith('/vehicles/1/status'))).toBe(
      true,
    )
  })

  it('al editar conserva el tipo actual aunque esté de baja y no ofrece los inactivos', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(respuestaJson(pagina([{ ...veh('1', 'PBA-1234'), type: 'TRICICLO' }]))),
    )
    pantalla()
    await screen.findByText('PBA-1234')
    fireEvent.click(screen.getByRole('button', { name: 'Editar PBA-1234' }))

    const tipo = within(screen.getByRole('dialog')).getByLabelText(/Tipo/)
    await screen.findByRole('option', { name: 'Camión' })
    expect(tipo).toHaveValue('TRICICLO')
    expect(screen.getByRole('option', { name: 'TRICICLO (de baja)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled()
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

  it('placa y capacidad solo admiten su formato y se envían limpias', async () => {
    fetchMock.mockImplementation((_url, init) =>
      Promise.resolve(
        init?.method === 'POST'
          ? respuestaJson(veh('9', 'PBA-1234'), 201)
          : respuestaJson(pagina(LISTA)),
      ),
    )
    pantalla()
    await screen.findByText('PBA-1234')
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo vehículo' }))
    const placa = screen.getByLabelText(/Placa/)
    const capacidad = screen.getByLabelText(/Capacidad/)
    fireEvent.change(placa, { target: { value: 'pba 1234 xx' } })
    expect(placa).toHaveValue('PBA-1234')
    fireEvent.change(capacidad, { target: { value: '1500' } })
    fireEvent.change(capacidad, { target: { value: '1500.5' } })
    fireEvent.change(capacidad, { target: { value: '1500e' } })
    fireEvent.change(capacidad, { target: { value: '1500000' } })
    expect(capacidad).toHaveValue('1500')
    await screen.findByRole('option', { name: 'Camión' })
    fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(/Tipo/), {
      target: { value: 'CAMION' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(metodos().some((m) => m.startsWith('POST'))).toBe(true))
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      plate: 'PBA-1234',
      type: 'CAMION',
      capacityKg: 1500,
      picoPlacaExemption: null,
    })
  })

  const EXENTO = {
    ...veh('1', 'PBA-1234'),
    picoPlacaExemption: { reason: 'Ambulancia', validUntil: '2026-12-25' },
  }

  function servidorExento(items: unknown[], escritura?: () => Response) {
    fetchMock.mockImplementation((_url, init) =>
      Promise.resolve(init?.method && escritura ? escritura() : respuestaJson(pagina(items))),
    )
  }
  const enviado = (metodo: string) =>
    JSON.parse(String(fetchMock.mock.calls.find(([, i]) => i?.method === metodo)?.[1]?.body))

  it('marca los exentos y distingue la exención vencida sin correr el día', async () => {
    // Las 23:00 del 25 en Quito: el 25 sigue vigente aunque en UTC ya sea 26.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-26T04:00:00Z') })
    servidorExento([
      EXENTO,
      {
        ...veh('2', 'PCD-5678'),
        picoPlacaExemption: { reason: 'Permiso', validUntil: '2026-12-24' },
      },
      { ...veh('3', 'PEF-1111'), picoPlacaExemption: { reason: 'Oficial', validUntil: null } },
    ])
    pantalla()

    const vigente = (await screen.findByText('PBA-1234')).closest('tr')!
    expect(within(vigente).getByText('Exento')).toBeInTheDocument()
    expect(within(vigente).getByText('hasta el 25 de diciembre de 2026')).toBeInTheDocument()
    const vencida = screen.getByText('PCD-5678').closest('tr')!
    expect(within(vencida).getByText('Exención vencida')).toBeInTheDocument()
    const sinFin = screen.getByText('PEF-1111').closest('tr')!
    expect(within(sinFin).getByText('Exento')).toBeInTheDocument()
    vi.useRealTimers()
  })

  it('pone una exención al crear, con motivo obligatorio', async () => {
    servidorExento(LISTA, () => respuestaJson(veh('9', 'XYZ-9999'), 201))
    pantalla()
    await screen.findByText('PBA-1234')
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo vehículo' }))
    fireEvent.change(screen.getByLabelText(/Placa/), { target: { value: 'XYZ-9999' } })
    await screen.findByRole('option', { name: 'Camión' })
    fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(/Tipo/), {
      target: { value: 'MOTO' },
    })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Exento de pico y placa' }))
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText(/Motivo/), { target: { value: ' Emergencias ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Vehículo XYZ-9999 creado')).toBeInTheDocument()
    expect(enviado('POST').picoPlacaExemption).toEqual({
      reason: 'Emergencias',
      validUntil: null,
    })
  })

  it('al editar conserva la exención', async () => {
    servidorExento([EXENTO], () => respuestaJson(EXENTO))
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Editar PBA-1234' }))
    expect(screen.getByLabelText(/Motivo/)).toHaveValue('Ambulancia')
    expect(screen.getByLabelText('Vigente hasta')).toHaveValue('2026-12-25')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Vehículo PBA-1234 actualizado')).toBeInTheDocument()
    expect(enviado('PUT').picoPlacaExemption).toEqual(EXENTO.picoPlacaExemption)
  })

  it('quitar la exención refresca el aviso de pico y placa de la torre', async () => {
    const invalidar = vi.spyOn(QueryClient.prototype, 'invalidateQueries')
    const exento = { ...veh('1', 'PBA-1234'), picoPlacaExemption: { reason: 'Salud' } }
    fetchMock.mockImplementation((_url, init) =>
      Promise.resolve(respuestaJson(init?.method === 'PUT' ? exento : pagina([exento]))),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Editar PBA-1234' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Exento de pico y placa' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    await waitFor(() =>
      expect(invalidar).toHaveBeenCalledWith({ queryKey: ['pico-y-placa', 'aviso'] }),
    )
    invalidar.mockRestore()
  })

  it('al desmarcar la casilla envía null', async () => {
    servidorExento([EXENTO], () => respuestaJson(veh('1', 'PBA-1234')))
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Editar PBA-1234' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Exento de pico y placa' }))
    expect(screen.queryByLabelText(/Motivo/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Vehículo PBA-1234 actualizado')).toBeInTheDocument()
    expect(enviado('PUT')).toHaveProperty('picoPlacaExemption', null)
  })

  it('muestra los errores del servidor en los campos de la exención', async () => {
    servidorExento([EXENTO], () =>
      respuestaJson(
        {
          status: 422,
          errors: [
            { field: 'picoPlacaExemption.reason', message: 'Motivo rechazado' },
            { field: 'picoPlacaExemption.validUntil', message: 'Fecha rechazada' },
          ],
        },
        422,
      ),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Editar PBA-1234' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Motivo rechazado')).toBeInTheDocument()
    expect(screen.getByText('Fecha rechazada')).toBeInTheDocument()
  })
})
