import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../../shared/ui/Toast'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { SeccionContext } from '../seccionActual'
import { FeriadosPage } from './FeriadosPage'

const feriado = (id: string, date: string, name: string, kind = 'FERIADO') => ({
  id,
  date,
  name,
  kind,
})
const ANIOS: Record<string, unknown[]> = {
  '2026': [feriado('a', '2026-12-25', 'Navidad')],
  '2027': [
    feriado('1', '2027-01-01', 'Año Nuevo'),
    feriado('2', '2027-05-03', 'Paro de buses', 'SUSPENSION'),
  ],
}

function servidor(anios = ANIOS, escritura?: () => Response) {
  fetchMock.mockImplementation((url, init) => {
    if (init?.method && escritura) return Promise.resolve(escritura())
    const anio = new URL(String(url), 'http://x').searchParams.get('year') ?? ''
    return Promise.resolve(respuestaJson(anios[anio] ?? []))
  })
}

function pantalla() {
  render(
    <MemoryRouter>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ToastProvider>
          <SeccionContext
            value={{ etiqueta: 'Feriados', grupo: 'Operación', permiso: 'GESTIONAR_ALERTAS' }}
          >
            <FeriadosPage />
          </SeccionContext>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

const llamadas = (metodo: string) => fetchMock.mock.calls.filter(([, i]) => i?.method === metodo)
const escribir = (etiqueta: RegExp, valor: string) =>
  fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(etiqueta), {
    target: { value: valor },
  })

describe('FeriadosPage', () => {
  beforeEach(() => {
    // Las 23:00 del 31 de diciembre en Quito ya son 2027 en UTC.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-01T04:00:00Z') })
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    vi.useRealTimers()
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('abre en el año actual de Quito', async () => {
    servidor()
    pantalla()

    expect(await screen.findByText('Navidad')).toBeInTheDocument()
    expect(screen.getByLabelText('Año')).toHaveDisplayValue('2026')
  })

  it('ofrece los años en orden, con el actual elegido', async () => {
    servidor()
    pantalla()
    await screen.findByText('Navidad')

    const anio = screen.getByLabelText('Año')
    expect(
      within(anio)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['2024', '2025', '2026', '2027', '2028', '2029'])
    expect(anio).toHaveDisplayValue('2026')
  })

  it('lista la fecha legible, sin correr el día, con día de la semana y clase', async () => {
    servidor()
    pantalla()
    await screen.findByText('Navidad')
    fireEvent.change(screen.getByLabelText('Año'), { target: { value: '2027' } })

    const fila = (await screen.findByText('Año Nuevo')).closest('tr')!
    expect(within(fila).getByText('1 de enero de 2027')).toBeInTheDocument()
    expect(within(fila).getByText('viernes')).toBeInTheDocument()
    expect(within(fila).getByText('Feriado')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('Suspensión')).toBeInTheDocument()
  })

  it('avisa si el año en curso o el siguiente no tiene feriados', async () => {
    servidor({ '2027': [feriado('2', '2027-05-03', 'Paro', 'SUSPENSION')] })
    pantalla()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No hay feriados cargados para 2026 ni para 2027',
    )
  })

  it('con los dos años cargados no avisa', async () => {
    servidor()
    pantalla()
    await screen.findByText('Navidad')

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('no avisa mientras carga', () => {
    fetchMock.mockImplementation(() => new Promise<Response>(() => undefined))
    pantalla()

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('si la consulta falla muestra el error y no el aviso', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(respuestaJson({ status: 500 }, 500)))
    pantalla()

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar')
    expect(screen.queryByText(/No hay feriados cargados/)).not.toBeInTheDocument()
  })

  it('crea con POST y la fecha tal cual, y muestra su año', async () => {
    servidor(ANIOS, () => respuestaJson(feriado('9', '2027-02-08', 'Carnaval'), 201))
    pantalla()
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo feriado' }))
    escribir(/Fecha/, '2027-02-08')
    escribir(/Nombre/, ' Carnaval ')
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }))

    expect(await screen.findByText('«Carnaval» creado')).toBeInTheDocument()
    expect(String(llamadas('POST')[0]![0])).toMatch(/\/holidays$/)
    expect(JSON.parse(String(llamadas('POST')[0]![1]!.body))).toEqual({
      date: '2027-02-08',
      name: 'Carnaval',
      kind: 'FERIADO',
    })
    await waitFor(() => expect(screen.getByLabelText('Año')).toHaveValue('2027'))
  })

  it('valida fecha y nombre', () => {
    servidor()
    pantalla()
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo feriado' }))
    const dialogo = screen.getByRole('dialog')
    escribir(/Fecha/, '1999-01-01')
    fireEvent.blur(within(dialogo).getByLabelText(/Fecha/))

    expect(within(dialogo).getByText('El año debe estar entre 2000 y 2100')).toBeInTheDocument()
    expect(within(dialogo).getByRole('button', { name: 'Crear' })).toBeDisabled()
  })

  it('edita con PUT y el 409 sale bajo la fecha', async () => {
    servidor(ANIOS, () =>
      respuestaJson({ status: 409, detail: 'Ya hay un feriado o suspensión el 2026-12-25' }, 409),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Navidad' }))
    escribir(/Clase/, 'SUSPENSION')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByText(/Ya hay un feriado o suspensión el/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Fecha/)).toHaveAttribute('aria-invalid', 'true')
    expect(String(llamadas('PUT')[0]![0])).toMatch(/\/holidays\/a$/)
    expect(JSON.parse(String(llamadas('PUT')[0]![1]!.body))).toEqual({
      date: '2026-12-25',
      name: 'Navidad',
      kind: 'SUSPENSION',
    })
  })

  it('el 422 se muestra en su campo', async () => {
    servidor(ANIOS, () =>
      respuestaJson({ status: 422, errors: [{ field: 'name', message: 'Muy largo' }] }, 422),
    )
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Navidad' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByText('Muy largo')).toBeInTheDocument()
  })

  it('borrar un feriado refresca el aviso de pico y placa de la torre', async () => {
    const invalidar = vi.spyOn(QueryClient.prototype, 'invalidateQueries')
    servidor(ANIOS, () => new Response(null, { status: 204 }))
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Borrar Navidad' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Borrar' }))

    await waitFor(() =>
      expect(invalidar).toHaveBeenCalledWith({ queryKey: ['pico-y-placa', 'aviso'] }),
    )
    invalidar.mockRestore()
  })

  it('crear un feriado refresca el aviso de pico y placa de la torre', async () => {
    const invalidar = vi.spyOn(QueryClient.prototype, 'invalidateQueries')
    servidor(ANIOS, () => respuestaJson(feriado('9', '2027-03-26', 'Viernes Santo'), 201))
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo feriado' }))
    escribir(/Fecha/, '2027-03-26')
    escribir(/Nombre/, 'Viernes Santo')
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }))

    await waitFor(() =>
      expect(invalidar).toHaveBeenCalledWith({ queryKey: ['pico-y-placa', 'aviso'] }),
    )
    invalidar.mockRestore()
  })

  it('borra solo tras confirmar', async () => {
    servidor(ANIOS, () => new Response(null, { status: 204 }))
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Borrar Navidad' }))
    const confirmacion = screen.getByRole('alertdialog')

    expect(confirmacion).toHaveTextContent('25 de diciembre de 2026')
    expect(llamadas('DELETE')).toHaveLength(0)
    fireEvent.click(within(confirmacion).getByRole('button', { name: 'Borrar' }))

    expect(await screen.findByText('«Navidad» borrado')).toBeInTheDocument()
    expect(String(llamadas('DELETE')[0]![0])).toMatch(/\/holidays\/a$/)
  })
})
