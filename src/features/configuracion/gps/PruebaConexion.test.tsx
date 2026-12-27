import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../../auth/testing'
import type { EstadoConexion, MotivoRechazo } from './gpsApi'
import { PruebaConexion } from './PruebaConexion'

const LECTURA = {
  deviceTime: '2026-12-26T15:00:03Z',
  lat: -0.180653,
  lon: -78.467838,
  speedKmh: 18.52,
  accuracyM: 8,
}
const VACIO: EstadoConexion = { lastSignal: null, lastRejection: null, lastReading: null }
const senal = (receivedAt: string): EstadoConexion => ({
  lastSignal: { receivedAt, source: 'CELULAR' },
  lastRejection: null,
  lastReading: LECTURA,
})
/** Una señal que ya existía al empezar: no cuenta como nueva. */
const VIEJA = senal('2020-01-01T10:00:00Z')
const NUEVA = senal('2020-01-01T10:05:00Z')

let respuesta: () => Response
const respondeCon = (estado: EstadoConexion) => {
  respuesta = () => respuestaJson(estado)
}
const consultas = () => fetchMock.mock.calls.length
const pasar = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const estado = () => within(screen.getByRole('status', { name: 'Prueba de conexión' }))

function visibilidad(valor: 'hidden' | 'visible') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => valor })
  document.dispatchEvent(new Event('visibilitychange'))
}

async function empezar(tipo: 'celular' | 'gps' = 'celular') {
  const vista = render(
    <QueryClientProvider client={new QueryClient()}>
      <PruebaConexion dispositivoId="g2" tipo={tipo} />
    </QueryClientProvider>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Probar conexión' }))
  await pasar(0)
  return vista
}

describe('PruebaConexion', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', fetchMock)
    respondeCon(VACIO)
    fetchMock.mockImplementation(() => Promise.resolve(respuesta()))
  })
  afterEach(() => {
    visibilidad('visible')
    fetchMock.mockReset()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('espera, consulta cada 3 s y muestra el primer dato con su ubicación', async () => {
    await empezar()
    expect(estado().getByText('Esperando el primer dato…')).toBeInTheDocument()
    expect(String(fetchMock.mock.calls[0]![0])).toMatch(/\/gps-devices\/g2\/connection$/)
    await pasar(3_000)
    expect(consultas()).toBe(2)

    respondeCon(NUEVA)
    await pasar(3_000)
    expect(estado().getByText(/llegó el primer dato/)).toBeInTheDocument()
    expect(estado().getByText(/19 km\/h.*8 metros.*-0\.18065/)).toBeInTheDocument()
    expect(
      screen.getByRole('group', { name: 'Mapa con la ubicación recibida' }),
    ).toBeInTheDocument()
    await pasar(30_000)
    expect(consultas()).toBe(3)
  })

  it('una señal anterior a la prueba no cuenta como nueva', async () => {
    respondeCon(VIEJA)
    await empezar()
    await pasar(9_000)
    expect(estado().getByText('Esperando el primer dato…')).toBeInTheDocument()

    respondeCon(NUEVA)
    await pasar(3_000)
    expect(estado().getByText(/llegó el primer dato/)).toBeInTheDocument()
  })

  it.each<[MotivoRechazo, RegExp, RegExp]>([
    ['SIN_VEHICULO', /no tiene un vehículo/, /asígnale un vehículo/],
    ['TOKEN_INVALIDO', /no corresponde/, /Vuelve a copiar la dirección/],
    ['LECTURA_INVALIDA', /no son válidas/, /cielo abierto/],
    ['DEMASIADAS_LECTURAS', /demasiada frecuencia/, /Alarga el intervalo/],
    ['DISPOSITIVO_DE_BAJA', /dado de baja/, /Reactívalo/],
  ])('explica el rechazo %s y cómo resolverlo', async (reason, que, como) => {
    await empezar()
    respondeCon({ ...VACIO, lastRejection: { at: '2026-12-26T15:00:00Z', reason } })
    await pasar(3_000)

    expect(estado().getByText(que)).toBeInTheDocument()
    expect(estado().getByText(como)).toBeInTheDocument()
    expect(screen.queryByText(new RegExp(reason))).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Repetir la prueba' })).toBeInTheDocument()
  })

  it('a los 5 minutos se detiene, dice qué revisar y deja repetir', async () => {
    await empezar('gps')
    await pasar(5 * 60_000)

    expect(estado().getByText(/No llegó ningún dato/)).toBeInTheDocument()
    expect(screen.getByText(/APN de la operadora/)).toBeInTheDocument()
    const hechas = consultas()
    await pasar(60_000)
    expect(consultas()).toBe(hechas)
    fireEvent.click(screen.getByRole('button', { name: 'Repetir la prueba' }))
    await pasar(0)
    expect(consultas()).toBe(hechas + 1)
    expect(estado().getByText('Esperando el primer dato…')).toBeInTheDocument()
  })

  it('un corte de red pasajero no aborta la prueba', async () => {
    await empezar()
    respuesta = () => {
      throw new TypeError('Failed to fetch')
    }
    await pasar(3_000)
    expect(estado().getByText(/seguimos intentando/)).toBeInTheDocument()
    respuesta = () => respuestaJson({ detail: 'x' }, 503)
    await pasar(3_000)
    expect(estado().getByText('Esperando el primer dato…')).toBeInTheDocument()

    respondeCon(NUEVA)
    await pasar(3_000)
    expect(estado().getByText(/llegó el primer dato/)).toBeInTheDocument()
  })

  it('un error definitivo la detiene con un mensaje', async () => {
    respuesta = () => respuestaJson({ status: 404, detail: 'El dispositivo ya no existe' }, 404)
    await empezar()
    expect(estado().getByText('El dispositivo ya no existe')).toBeInTheDocument()
    await pasar(30_000)
    expect(consultas()).toBe(1)
  })

  it('con la pestaña oculta no consulta ni gasta tiempo, y al volver sigue', async () => {
    await empezar()
    await act(async () => visibilidad('hidden'))
    await pasar(10 * 60_000)
    expect(consultas()).toBe(1)
    expect(estado().getByText('Esperando el primer dato…')).toBeInTheDocument()

    respondeCon(NUEVA)
    await act(async () => visibilidad('visible'))
    await pasar(0)
    expect(estado().getByText(/llegó el primer dato/)).toBeInTheDocument()
  })

  it('al cerrar la ventana deja de consultar', async () => {
    const vista = await empezar()
    vista.unmount()
    await pasar(30_000)
    expect(consultas()).toBe(1)
  })
})
