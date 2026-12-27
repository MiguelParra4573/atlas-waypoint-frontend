import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { ToastProvider } from '../../../shared/ui/Toast'
import { SeccionContext } from '../seccionActual'
import { ReglasAlertaPage } from './ReglasAlertaPage'
import { PICO_INICIAL } from './testing'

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
      <ToastProvider>
        <SeccionContext
          value={{ etiqueta: 'Reglas de alerta', grupo: 'Operación', permiso: 'GESTIONAR_ALERTAS' }}
        >
          <ReglasAlertaPage />
        </SeccionContext>
      </ToastProvider>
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

  it('muestra las cinco reglas con sus parámetros y la fecha de actualización', async () => {
    servidor(() => REGLAS)
    pantalla()

    const parada = await screen.findByRole('region', { name: 'Parada prolongada' })
    expect(within(parada).getByLabelText(/Parada mínima/)).toHaveValue('600')
    expect(within(parada).getByText(/Actualizada/)).toBeInTheDocument()
    expect(screen.getAllByRole('region')).toHaveLength(5)
    const salida = screen.getByRole('region', { name: 'Salida de zona' })
    expect(within(salida).getByText('Esta regla no tiene parámetros.')).toBeInTheDocument()
    expect(within(salida).getByLabelText('Severidad')).toHaveValue('HIGH')
  })

  it('la regla de pico y placa no tiene tarjeta genérica', async () => {
    servidor(() => [...REGLAS, { ...base, ...nulos, type: 'PICO_Y_PLACA', enabled: false }])
    pantalla()

    await screen.findByRole('region', { name: 'Parada prolongada' })
    expect(screen.getAllByRole('region')).toHaveLength(5)
    expect(screen.queryByRole('region', { name: 'Pico y placa' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Guardar regla Pico y placa' })).toBeNull()
  })

  it('guarda una regla con PUT solo con los parámetros de su tipo', async () => {
    servidor(
      () => REGLAS,
      () => respuestaJson({ ...REGLAS[0], limiteGlobalKmh: 90, severity: 'HIGH' }),
    )
    pantalla()
    const card = await screen.findByRole('region', { name: 'Exceso de velocidad' })

    fireEvent.change(within(card).getByLabelText('Severidad'), { target: { value: 'HIGH' } })
    fireEvent.change(within(card).getByLabelText(/Límite global/), { target: { value: '90' } })
    fireEvent.click(within(card).getByRole('checkbox'))
    fireEvent.click(within(card).getByRole('button', { name: /Guardar/ }))

    await waitFor(() => expect(puts()).toHaveLength(1))
    expect(String(puts()[0]![0])).toMatch(/\/alert-rules\/SPEEDING$/)
    expect(JSON.parse(String(puts()[0]![1]!.body))).toEqual({
      enabled: false,
      severity: 'HIGH',
      lecturasDeExceso: 3,
      limiteGlobalKmh: 90,
    })
    expect(await screen.findByText('Regla «Exceso de velocidad» guardada')).toBeInTheDocument()
  })

  it('valida los rangos y bloquea Guardar', async () => {
    servidor(() => REGLAS)
    pantalla()
    const card = await screen.findByRole('region', { name: 'Sin señal' })

    const campo = within(card).getByLabelText(/Tiempo sin señal/)
    fireEvent.change(campo, { target: { value: '5' } })
    fireEvent.blur(campo)

    expect(within(card).getByText(/entero entre 15 y 3600/)).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: /Guardar/ })).toBeDisabled()
    expect(puts()).toHaveLength(0)
  })

  it('muestra el 422 del backend bajo el campo', async () => {
    servidor(
      () => REGLAS,
      () =>
        respuestaJson(
          { status: 422, errors: [{ field: 'paradaMinimaS', message: 'Fuera de rango' }] },
          422,
        ),
    )
    pantalla()
    const card = await screen.findByRole('region', { name: 'Parada prolongada' })

    fireEvent.click(within(card).getByRole('button', { name: /Guardar/ }))

    expect(await within(card).findByText('Fuera de rango')).toBeInTheDocument()
  })

  it('los parámetros ignoran lo que no es un entero', async () => {
    servidor(() => REGLAS)
    pantalla()
    const card = await screen.findByRole('region', { name: 'Sin señal' })
    const campo = within(card).getByLabelText(/Tiempo sin señal/)

    fireEvent.change(campo, { target: { value: '90' } })
    fireEvent.change(campo, { target: { value: '90.5' } })
    fireEvent.change(campo, { target: { value: '90s' } })
    fireEvent.change(campo, { target: { value: '90000' } })

    expect(campo).toHaveValue('90')
  })
})
