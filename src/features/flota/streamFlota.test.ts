import { fetchEventSource } from '@microsoft/fetch-event-source'
import { QueryClient } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { jwtDePrueba } from '../auth/testing'
import { useSessionStore } from '../auth/sessionStore'
import { useFlotaStore } from './flotaStore'
import { AGRUPAR_MS, mantenerStream } from './streamFlota'

vi.mock('@microsoft/fetch-event-source', () => ({ fetchEventSource: vi.fn() }))
const refrescar = vi.hoisted(() => vi.fn())
const pedir = vi.hoisted(() => vi.fn())
vi.mock('../../shared/api/http', () => ({ refreshAccessToken: refrescar, apiFetch: pedir }))

const mock = vi.mocked(fetchEventSource)
type Opciones = Parameters<typeof fetchEventSource>[1]

describe('mantenerStream', () => {
  beforeEach(() => {
    useFlotaStore.getState().reiniciar()
    useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION']))
  })
  afterEach(() => {
    mock.mockReset()
    refrescar.mockReset()
    pedir.mockReset()
  })

  it('aplica eventos, reconecta con Last-Event-ID tras un cierre y refresca el token', async () => {
    const control = new AbortController()
    const nuevo = jwtDePrueba(['VER_OPERACION'], 'ADMIN')
    refrescar.mockResolvedValue({ accessToken: nuevo, expiresAt: 'x' })
    const cabeceras: unknown[] = []
    mock.mockImplementationOnce(async (_url, o: Opciones) => {
      cabeceras.push(o.headers)
      await o.onopen?.(new Response(null, { status: 200 }))
      o.onmessage?.({ id: '7', event: 'position', data: '{"tipo":"x"}' })
      o.onmessage?.({ id: '8', event: 'position', data: 'no es json' })
      o.onclose?.()
    })
    mock.mockImplementationOnce(async (_url, o: Opciones) => {
      cabeceras.push(o.headers)
      control.abort()
      await Promise.resolve()
    })
    await mantenerStream(control.signal, new QueryClient(), 0)
    expect(refrescar).toHaveBeenCalledTimes(1)
    expect(cabeceras[1]).toMatchObject({ 'Last-Event-ID': '8', Authorization: `Bearer ${nuevo}` })
    expect(useFlotaStore.getState().conexion).toBe('reconectando')
  })

  it('junta los avisos de alertas en una sola petición de totales', async () => {
    vi.useFakeTimers()
    try {
      const control = new AbortController()
      const cliente = new QueryClient()
      const invalidar = vi.spyOn(cliente, 'invalidateQueries')
      let emitir = (_n: number) => {}
      mock.mockImplementation(async (_url, o: Opciones) => {
        emitir = (n) => {
          for (let i = 0; i < n; i += 1) o.onmessage?.({ id: '', event: 'alert', data: '{}' })
        }
        await new Promise(() => undefined)
      })
      void mantenerStream(control.signal, cliente, 0)
      const totales = { queryKey: ['bandeja', 'totales'] }

      emitir(20)
      expect(invalidar).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(AGRUPAR_MS)
      expect(invalidar.mock.calls).toEqual([[totales]])

      emitir(1)
      control.abort()
      await vi.advanceTimersByTimeAsync(AGRUPAR_MS)
      expect(invalidar).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('tras eventos de entrega relee la flota una vez, sin atrasar posiciones', async () => {
    vi.useFakeTimers()
    try {
      const posicion = (ts: string, lat: number, status: string) => ({
        vehicleId: 'v1',
        ts,
        lat,
        lon: -78,
        speedKmh: 10,
        headingDeg: null,
        plate: 'ABC123',
        status,
      })
      useFlotaStore.getState().cargar([posicion('2026-12-21T10:00:00Z', 1, 'ACTIVE')])
      pedir.mockResolvedValue([posicion('2026-12-21T10:00:00Z', 1, 'IDLE')])
      const control = new AbortController()
      mock.mockImplementation(async (_url, o: Opciones) => {
        // Después de la instantánea ya llegó en vivo una posición más nueva.
        o.onmessage?.({
          id: '',
          event: 'position',
          data: JSON.stringify({
            tipo: 'position',
            vehicleId: 'v1',
            datos: { lat: 2, lon: -78, ts: '2026-12-21T10:00:05Z' },
          }),
        })
        o.onmessage?.({ id: '', event: 'delivery', data: '{}' })
        o.onmessage?.({ id: '', event: 'delivery', data: '{}' })
        await new Promise(() => undefined)
      })
      void mantenerStream(control.signal, new QueryClient(), 0)

      await vi.advanceTimersByTimeAsync(AGRUPAR_MS)

      expect(pedir).toHaveBeenCalledTimes(1)
      expect(pedir).toHaveBeenCalledWith('/fleet/snapshot')
      expect(useFlotaStore.getState().vehiculos['v1']).toMatchObject({ lat: 2, status: 'IDLE' })
      control.abort()
    } finally {
      vi.useRealTimers()
    }
  })

  it('un 401 refresca; si el refresh falla cierra la sesión y termina', async () => {
    refrescar.mockRejectedValue(new Error('no'))
    mock.mockImplementation(async (_url, o: Opciones) => {
      await o.onopen?.(new Response(null, { status: 401 }))
    })
    await mantenerStream(new AbortController().signal, new QueryClient(), 0)
    expect(useSessionStore.getState().status).toBe('anonymous')
  })

  it('un refresh sin red no cierra la sesión: espera y reintenta', async () => {
    const control = new AbortController()
    refrescar.mockRejectedValue(new TypeError('Failed to fetch'))
    mock.mockImplementationOnce(async (_url, o: Opciones) => {
      await o.onopen?.(new Response(null, { status: 401 }))
    })
    mock.mockImplementationOnce(async () => {
      control.abort()
    })
    await mantenerStream(control.signal, new QueryClient(), 0)
    expect(mock).toHaveBeenCalledTimes(2)
    expect(useSessionStore.getState().status).toBe('authenticated')
  })

  it('un error de red espera y reintenta sin refrescar', async () => {
    const control = new AbortController()
    mock.mockImplementationOnce(async (_url, o: Opciones) => {
      await o.onopen?.(new Response(null, { status: 500 }))
    })
    mock.mockImplementationOnce(async () => {
      control.abort()
    })
    await mantenerStream(control.signal, new QueryClient(), 0)
    expect(refrescar).not.toHaveBeenCalled()
    expect(mock).toHaveBeenCalledTimes(2)
  })

  it('un 429 espera Retry-After, muestra el estado de espera y no reintenta antes', async () => {
    vi.useFakeTimers()
    try {
      const control = new AbortController()
      mock.mockImplementationOnce(async (_url, o: Opciones) => {
        await o.onopen?.(new Response(null, { status: 429, headers: { 'Retry-After': '7' } }))
      })
      mock.mockImplementationOnce(async () => {
        control.abort()
      })
      const fin = mantenerStream(control.signal, new QueryClient(), 0)
      await vi.advanceTimersByTimeAsync(6900)
      expect(mock).toHaveBeenCalledTimes(1)
      expect(useFlotaStore.getState().conexion).toBe('esperando')
      await vi.advanceTimersByTimeAsync(200)
      await fin
      expect(mock).toHaveBeenCalledTimes(2)
      expect(refrescar).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })
})
