import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { logout } from './authService'
import { useSessionStore } from './sessionStore'
import { fetchMock, respuestaJson, sesionDePrueba } from './testing'

describe('logout', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    useSessionStore.getState().setAccessToken(sesionDePrueba(['VER_OPERACION']).accessToken)
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('avisa al backend con el Bearer y limpia la sesión', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 200 }))

    await logout()

    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost:8080/auth/logout')
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('Authorization')).toMatch(
      /^Bearer /,
    )
    expect(useSessionStore.getState().status).toBe('anonymous')
  })

  it('limpia la sesión aunque el backend falle', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    await logout()

    expect(useSessionStore.getState().accessToken).toBeNull()
  })

  it('si el token venció y el refresh falla, cierra la sesión igual', async () => {
    fetchMock
      .mockResolvedValueOnce(respuestaJson({}, 401))
      .mockResolvedValueOnce(respuestaJson({}, 401))

    await logout()

    expect(useSessionStore.getState().status).toBe('anonymous')
  })
})
