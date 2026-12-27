import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { ToastProvider } from '../../../shared/ui/Toast'
import { SeccionContext } from '../seccionActual'
import { ReglasAlertaPage } from './ReglasAlertaPage'
import { abrirEdicionDe, confirmar, elegirAccion, fila, PICO_INICIAL } from './testing'

const base = { enabled: true, severity: 'MEDIUM', updatedAt: null, updatedBy: null }
const nulos = {
  lecturasDeExceso: null,
  paradaMinimaS: null,
  limiteGlobalKmh: null,
  sinSenalS: null,
}
const REGLAS = [
  { ...base, ...nulos, type: 'SPEEDING', lecturasDeExceso: 3, limiteGlobalKmh: 80 },
  { ...base, ...nulos, type: 'GEOFENCE_EXIT', severity: 'HIGH' },
  { ...base, ...nulos, type: 'LONG_STOP', paradaMinimaS: 600, updatedAt: '2026-12-20T15:00:00Z' },
  { ...base, ...nulos, type: 'NO_SIGNAL', sinSenalS: 120 },
  { ...base, ...nulos, type: 'DELIVERY_DELAYED' },
]

function pantalla() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <ToastProvider>
          <SeccionContext
            value={{
              etiqueta: 'Reglas de alerta',
              grupo: 'Operación',
              permiso: 'GESTIONAR_ALERTAS',
            }}
          >
            <ReglasAlertaPage />
          </SeccionContext>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

/** La página lee además el pico y placa: esa ruta se contesta aparte en todas las pruebas. */
function servidor(reglas: () => unknown, escritura?: () => Response) {
  fetchMock.mockImplementation((url, init) => {
    if (String(url).includes('/pico-y-placa')) return Promise.resolve(respuestaJson(PICO_INICIAL))
    if (init?.method === 'PUT' && escritura) return Promise.resolve(escritura())
    return Promise.resolve(respuestaJson(reglas()))
  })
}

const puts = () => fetchMock.mock.calls.filter(([, i]) => i?.method === 'PUT')

describe('ReglasAlertaPage', () => {
  beforeEach(() => vi.stubGlobal('fetch', fetchMock))
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('lista en una sola tabla las reglas de fábrica y el pico y placa', async () => {
    servidor(() => [...REGLAS, { ...base, ...nulos, type: 'PICO_Y_PLACA', enabled: false }])
    pantalla()

    const parada = await fila('Parada prolongada')
    expect(within(parada).getByText('Detenido más de 10 min')).toBeInTheDocument()
    expect(within(parada).getByText('De fábrica')).toBeInTheDocument()
    expect(within(parada).getByText('Toda la flota')).toBeInTheDocument()
    expect(within(await fila('Salida de zona')).getByText('Alta')).toBeInTheDocument()
    await fila('Pico y placa')
    expect(screen.getAllByRole('table')).toHaveLength(1)
    // Cabecera, cinco de fábrica y el pico y placa: su fila de la lista general no se repite.
    expect(screen.getAllByRole('row')).toHaveLength(7)
  })

  it('la ventana muestra solo los campos de esa regla y la fecha de actualización', async () => {
    servidor(() => REGLAS)
    pantalla()
    await abrirEdicionDe('Parada prolongada')
    const parada = within(screen.getByRole('dialog'))

    expect(parada.getByLabelText(/Parada mínima/)).toHaveValue('600')
    expect(parada.getByText(/Actualizada/)).toBeInTheDocument()
    expect(parada.queryByLabelText(/Límite global/)).not.toBeInTheDocument()
    fireEvent.click(parada.getByRole('button', { name: 'Cancelar' }))

    await abrirEdicionDe('Salida de zona')
    const salida = within(screen.getByRole('dialog'))
    expect(salida.getByText('Esta regla no tiene parámetros.')).toBeInTheDocument()
    expect(salida.getByLabelText('Gravedad')).toHaveValue('HIGH')
    expect(salida.getByText('Sin cambios aún')).toBeInTheDocument()
  })

  it('el foco vuelve al botón que abrió la ventana', async () => {
    servidor(() => REGLAS)
    pantalla()
    const editar = await screen.findByRole('button', { name: 'Editar Sin señal' })
    editar.focus()
    fireEvent.click(editar)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })

    expect(editar).toHaveFocus()
  })

  it('guarda una regla con PUT solo con los parámetros de su tipo', async () => {
    servidor(
      () => REGLAS,
      () => respuestaJson({ ...REGLAS[0], limiteGlobalKmh: 90, severity: 'HIGH' }),
    )
    pantalla()
    await abrirEdicionDe('Exceso de velocidad')
    const ventana = within(screen.getByRole('dialog'))

    fireEvent.change(ventana.getByLabelText('Gravedad'), { target: { value: 'HIGH' } })
    fireEvent.change(ventana.getByLabelText(/Límite global/), { target: { value: '90' } })
    fireEvent.click(ventana.getByRole('checkbox', { name: 'Regla activa' }))
    fireEvent.click(ventana.getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(puts()).toHaveLength(1))
    expect(String(puts()[0]![0])).toMatch(/\/alert-rules\/SPEEDING$/)
    expect(JSON.parse(String(puts()[0]![1]!.body))).toEqual({
      enabled: false,
      severity: 'HIGH',
      lecturasDeExceso: 3,
      limiteGlobalKmh: 90,
    })
    expect(await screen.findByText('Regla «Exceso de velocidad» guardada')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('valida los rangos y bloquea Guardar', async () => {
    servidor(() => REGLAS)
    pantalla()
    await abrirEdicionDe('Sin señal')
    const ventana = within(screen.getByRole('dialog'))

    const campo = ventana.getByLabelText(/Tiempo sin señal/)
    fireEvent.change(campo, { target: { value: '5' } })
    fireEvent.blur(campo)

    expect(ventana.getByText(/entero entre 15 y 3600/)).toBeInTheDocument()
    expect(ventana.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    expect(puts()).toHaveLength(0)
  })

  it.each([
    ['paradaMinimaS', 'Fuera de rango'],
    ['severity', 'Severidad inválida'],
  ])('muestra el 422 de %s bajo su campo', async (field, message) => {
    servidor(
      () => REGLAS,
      () => respuestaJson({ status: 422, errors: [{ field, message }] }, 422),
    )
    pantalla()
    await abrirEdicionDe('Parada prolongada')

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText(message)).toHaveClass('a-field__error')
  })

  it('los parámetros ignoran lo que no es un entero', async () => {
    servidor(() => REGLAS)
    pantalla()
    await abrirEdicionDe('Sin señal')
    const campo = screen.getByLabelText(/Tiempo sin señal/)

    fireEvent.change(campo, { target: { value: '90' } })
    fireEvent.change(campo, { target: { value: '90.5' } })
    fireEvent.change(campo, { target: { value: '90s' } })
    fireEvent.change(campo, { target: { value: '90000' } })

    expect(campo).toHaveValue('90')
  })

  it('las de fábrica no se eliminan y se desactivan solo tras confirmar', async () => {
    servidor(
      () => REGLAS,
      () => respuestaJson(REGLAS[2]),
    )
    pantalla()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Más acciones de Parada prolongada' }),
    )
    expect(screen.queryByRole('menuitem', { name: 'Eliminar' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Desactivar' }))

    expect(screen.getByRole('alertdialog')).toHaveTextContent('paradas prolongadas')
    expect(puts()).toHaveLength(0)
    confirmar('Desactivar')

    expect(await screen.findByText('Regla «Parada prolongada» desactivada')).toBeInTheDocument()
    expect(String(puts()[0]![0])).toMatch(/\/alert-rules\/LONG_STOP$/)
    expect(JSON.parse(String(puts()[0]![1]!.body))).toEqual({
      enabled: false,
      severity: 'MEDIUM',
      paradaMinimaS: 600,
    })
  })

  it('activa sin preguntar y avisa si el servidor no puede', async () => {
    servidor(
      () => [{ ...REGLAS[1], enabled: false }],
      () => respuestaJson({ status: 503, detail: 'Base no disponible' }, 503),
    )
    pantalla()
    await elegirAccion('Salida de zona', 'Activar')

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    await waitFor(() => expect(puts()).toHaveLength(1))
    expect(JSON.parse(String(puts()[0]![1]!.body))).toEqual({ enabled: true, severity: 'HIGH' })
    expect(await screen.findByText(/disponible|No se pudo|intenta/i)).toBeInTheDocument()
  })
})
