import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../../shared/ui/Toast'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { SeccionContext } from '../seccionActual'
import { gruposPermitidos } from '../secciones'
import { HorarioPage } from './HorarioPage'
import type { Horario } from './horarioApi'

const GENERAL: Horario = {
  centerId: null,
  days: [1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, start: '08:00', end: '18:00' })),
  loadMinutes: 60,
  closingMarginMinutes: 60,
  breakMinutes: null,
  noticeMinutes: 120,
  serviceMinutes: 15,
}
const CENTROS = [
  { id: 'c1', name: 'CD Norte', lat: 0, lon: 0, address: null, active: true },
  { id: 'c2', name: 'CD Sur', lat: 0, lon: 0, address: null, active: true },
]

let horarios: Horario[]
let centros: typeof CENTROS
let rechazo: Response | null

const llamadas = (metodo: string) =>
  fetchMock.mock.calls.filter(([, init]) => (init?.method ?? 'GET') === metodo)
const cuerpo = (metodo: string) => JSON.parse(String(llamadas(metodo)[0]?.[1]?.body))
const ruta = (metodo: string) => String(llamadas(metodo)[0]?.[0])

function pantalla() {
  fetchMock.mockImplementation((url, init) => {
    if (init?.method === 'DELETE') return Promise.resolve(new Response(null, { status: 204 }))
    if (init?.method === 'PUT') {
      const centerId = /centers\/(\w+)/.exec(String(url))?.[1] ?? null
      return Promise.resolve(
        rechazo ?? respuestaJson({ ...JSON.parse(String(init.body)), centerId }),
      )
    }
    return Promise.resolve(
      String(url).includes('/distribution-centers')
        ? respuestaJson({ items: centros, page: 0, size: 200, total: centros.length })
        : respuestaJson(horarios),
    )
  })
  render(
    <MemoryRouter>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ToastProvider>
          <SeccionContext
            value={{
              etiqueta: 'Horario de trabajo',
              grupo: 'Operación',
              permiso: 'GESTIONAR_ENTREGAS',
            }}
          >
            <HorarioPage />
          </SeccionContext>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

const general = async () => within(await screen.findByRole('form', { name: 'Horario general' }))
const escribir = (destino: HTMLElement, value: string) =>
  fireEvent.change(destino, { target: { value } })

describe('HorarioPage', () => {
  beforeEach(() => {
    horarios = [GENERAL]
    centros = CENTROS
    rechazo = null
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('carga, resume al escribir y guarda con el cuerpo exacto', async () => {
    pantalla()
    const f = await general()
    expect(f.getByLabelText('Entrada del lunes')).toHaveValue('08:00')
    expect(f.getByLabelText('Trabaja el sábado')).not.toBeChecked()
    expect(f.getByText(/Lunes a viernes: .*\(8 h de reparto\)/)).toBeInTheDocument()
    expect(f.getByRole('button', { name: 'Guardar' })).toBeDisabled()

    fireEvent.click(f.getByLabelText('Trabaja el sábado'))
    expect(f.getByLabelText('Entrada del sábado')).toHaveValue('08:00')
    escribir(f.getByLabelText('Entrada del lunes'), '07:00')
    fireEvent.click(f.getByRole('button', { name: /Copiar las horas del lunes/ }))
    fireEvent.click(f.getByRole('switch', { name: 'Pausa de almuerzo' }))
    escribir(f.getByLabelText('Duración de la pausa'), '30')
    expect(
      f.getByText(/Lunes a sábado: el equipo entra a las 07:00.*\(8 h 30 min de reparto\)/),
    ).toBeInTheDocument()
    fireEvent.click(f.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Horario general guardado')).toBeInTheDocument()
    expect(ruta('PUT')).toMatch(/\/work-schedules\/default$/)
    expect(cuerpo('PUT')).toEqual({
      days: [1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({ dayOfWeek, start: '07:00', end: '18:00' })),
      loadMinutes: 60,
      closingMarginMinutes: 60,
      breakMinutes: 30,
      noticeMinutes: 120,
      serviceMinutes: 15,
    })
    expect(f.getByRole('button', { name: 'Guardar' })).toBeDisabled()
  })

  it('valida días, horas, minutos y que quede tiempo de reparto', async () => {
    pantalla()
    const f = await general()
    const guardar = f.getByRole('button', { name: 'Guardar' })

    escribir(f.getByLabelText('Salida del lunes'), '07:00')
    fireEvent.blur(f.getByLabelText('Salida del lunes'))
    expect(f.getByRole('alert')).toHaveTextContent('La salida debe ser posterior a la entrada')
    expect(guardar).toBeDisabled()
    escribir(f.getByLabelText('Salida del lunes'), '18:00')

    const carga = f.getByLabelText('Tiempo de carga antes de salir')
    escribir(carga, '1.5')
    expect(carga).toHaveValue('60')
    escribir(carga, '')
    fireEvent.blur(carga)
    expect(f.getByRole('alert')).toHaveTextContent('número entero')
    escribir(carga, '600')
    expect(f.getByRole('alert')).toHaveTextContent('no dejan tiempo de reparto el lunes')
    expect(guardar).toBeDisabled()
    escribir(carga, '60')

    for (const dia of ['lunes', 'martes', 'miércoles', 'jueves', 'viernes']) {
      fireEvent.click(f.getByLabelText(`Trabaja el ${dia}`))
    }
    expect(f.getByRole('alert')).toHaveTextContent('Marca al menos un día de trabajo.')
    expect(guardar).toBeDisabled()
  })

  it('muestra el 422 del servidor en su campo y conserva lo escrito', async () => {
    rechazo = respuestaJson({ field: 'loadMinutes', detail: 'La carga es demasiado larga' }, 422)
    pantalla()
    const f = await general()
    const carga = f.getByLabelText('Tiempo de carga antes de salir')
    escribir(carga, '90')
    fireEvent.click(f.getByRole('button', { name: 'Guardar' }))

    expect(await f.findByRole('alert')).toHaveTextContent('La carga es demasiado larga')
    expect(carga).toHaveAttribute('aria-invalid', 'true')
    expect(carga).toHaveValue('90')
  })

  it('lleva el error de un día enviado a ese día de la semana', async () => {
    horarios = [{ ...GENERAL, days: [{ dayOfWeek: 3, start: '08:00', end: '18:00' }] }]
    rechazo = respuestaJson({ field: 'days[0].start', detail: 'Muy temprano' }, 422)
    pantalla()
    const f = await general()
    escribir(f.getByLabelText('Entrada del miércoles'), '05:00')
    fireEvent.click(f.getByRole('button', { name: 'Guardar' }))

    expect(await f.findByRole('alert')).toHaveTextContent('Muy temprano')
    expect(f.getByLabelText('Entrada del miércoles')).toHaveAttribute('aria-invalid', 'true')
  })

  it('agrega, edita y quita el horario de un centro', async () => {
    pantalla()
    fireEvent.click(await screen.findByRole('button', { name: 'Agregar horario de un centro' }))
    let ventana = within(screen.getByRole('dialog'))
    fireEvent.click(ventana.getByRole('button', { name: 'Guardar' }))
    expect(ventana.getByRole('alert')).toHaveTextContent('Elige un centro.')
    escribir(ventana.getByLabelText(/Centro de distribución/), 'c2')
    escribir(ventana.getByLabelText('Salida del lunes'), '16:00')
    fireEvent.click(ventana.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Horario de CD Sur guardado')).toBeInTheDocument()
    expect(ruta('PUT')).toMatch(/\/work-schedules\/centers\/c2$/)
    expect(cuerpo('PUT')).not.toHaveProperty('centerId')
    expect(cuerpo('PUT').days[0]).toEqual({ dayOfWeek: 1, start: '08:00', end: '16:00' })

    fireEvent.click(screen.getByRole('button', { name: 'Editar el horario de CD Sur' }))
    ventana = within(screen.getByRole('dialog'))
    expect(ventana.getByLabelText('Salida del lunes')).toHaveValue('16:00')
    fireEvent.click(ventana.getByRole('button', { name: 'Cancelar' }))

    fireEvent.click(screen.getByRole('button', { name: 'Usar el general en CD Sur' }))
    expect(llamadas('DELETE')).toHaveLength(0)
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Usar el general' }),
    )
    expect(await screen.findByText('CD Sur usa el horario general')).toBeInTheDocument()
    expect(ruta('DELETE')).toMatch(/\/work-schedules\/centers\/c2$/)
    expect(
      screen.queryByRole('button', { name: 'Editar el horario de CD Sur' }),
    ).not.toBeInTheDocument()
  })

  it('sin centros lo dice y enlaza a donde se crean', async () => {
    centros = []
    pantalla()

    expect(await screen.findByRole('link', { name: 'Crear un centro' })).toHaveAttribute(
      'href',
      '/configuracion/centros-de-distribucion',
    )
  })

  it('sin GESTIONAR_ENTREGAS la sección no aparece', () => {
    const rutas = (permisos: Parameters<typeof gruposPermitidos>[0]) =>
      gruposPermitidos(permisos).flatMap((g) => g.secciones.map((s) => s.ruta))

    expect(rutas(['VER_OPERACION', 'GESTIONAR_ALERTAS'])).not.toContain('horario-de-trabajo')
    expect(rutas(['GESTIONAR_ENTREGAS'])).toContain('horario-de-trabajo')
  })
})
