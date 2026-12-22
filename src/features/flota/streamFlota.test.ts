import { fetchEventSource } from '@microsoft/fetch-event-source'
import { QueryClient } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { jwtDePrueba } from '../auth/testing'
import { useSessionStore } from '../auth/sessionStore'
import { useFlotaStore } from './flotaStore'
import { mantenerStream } from './streamFlota'

vi.mock('@microsoft/fetch-event-source', () => ({ fetchEventSource: vi.fn() }))
const refrescar = vi.hoisted(() => vi.fn())
vi.mock('../../shared/api/http', () => ({ refreshAccessToken: refrescar }))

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

  it('un 401 refresca; si el refresh falla cierra la sesión y termina', async () => {
    refrescar.mockRejectedValue(new Error('no'))
    mock.mockImplementation(async (_url, o: Opciones) => {
      await o.onopen?.(new Response(null, { status: 401 }))
    })
    await mantenerStream(new AbortController().signal, new QueryClient(), 0)
    expect(useSessionStore.getState().status).toBe('anonymous')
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
})
