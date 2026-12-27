import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch, configureHttp, refreshAccessToken, type SessionHooks } from './http'
import { MENSAJE_SIN_CONEXION } from './mensajeSeguro'
import { ApiError } from './problem'

const fetchMock = vi.fn<typeof fetch>()

function json(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
  })
}

function cabecera(llamada: number, nombre: string): string | null {
  const init = fetchMock.mock.calls[llamada]?.[1]
  return new Headers(init?.headers).get(nombre)
}

describe('apiFetch', () => {
  let token: string | null
  let hooks: SessionHooks

  beforeEach(() => {
    token = 'viejo'
    hooks = {
      getAccessToken: vi.fn(() => token),
      onTokenRefreshed: vi.fn((r) => {
        token = r.accessToken
      }),
      onSessionExpired: vi.fn(),
    }
    configureHttp(hooks)
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('manda el Bearer del store y las cookies', async () => {
    fetchMock.mockResolvedValueOnce(json({ ok: true }))

    const datos = await apiFetch<{ ok: boolean }>('/fleet/snapshot')

    expect(datos).toEqual({ ok: true })
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost:8080/fleet/snapshot')
    expect(fetchMock.mock.calls[0]?.[1]?.credentials).toBe('include')
    expect(cabecera(0, 'Authorization')).toBe('Bearer viejo')
  })

  it('serializa el cuerpo JSON', async () => {
    fetchMock.mockResolvedValueOnce(json({}))

    await apiFetch('/auth/login', { method: 'POST', json: { email: 'a@b.c' }, auth: false })

    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe('{"email":"a@b.c"}')
    expect(cabecera(0, 'Content-Type')).toBe('application/json')
    expect(cabecera(0, 'Authorization')).toBeNull()
  })

  it('ante un 401 refresca una vez y repite la petición con el token nuevo', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ detail: 'expirado' }, 401))
      .mockResolvedValueOnce(json({ accessToken: 'nuevo', expiresAt: 'x' }))
      .mockResolvedValueOnce(json({ ok: true }))

    const datos = await apiFetch('/alerts')

    expect(datos).toEqual({ ok: true })
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[1]?.[0]).toBe('http://localhost:8080/auth/refresh')
    expect(cabecera(1, 'Authorization')).toBeNull()
    expect(cabecera(2, 'Authorization')).toBe('Bearer nuevo')
    expect(hooks.onTokenRefreshed).toHaveBeenCalledWith({ accessToken: 'nuevo', expiresAt: 'x' })
    expect(hooks.onSessionExpired).not.toHaveBeenCalled()
  })

  it('no refresca por segunda vez si la repetición también da 401', async () => {
    fetchMock
      .mockResolvedValueOnce(json({}, 401))
      .mockResolvedValueOnce(json({ accessToken: 'nuevo', expiresAt: 'x' }))
      .mockResolvedValueOnce(json({ detail: 'sigue' }, 401))

    await expect(apiFetch('/alerts')).rejects.toMatchObject({ status: 401 })

    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(hooks.onSessionExpired).not.toHaveBeenCalled()
  })

  it('cierra la sesión si el refresh falla', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ detail: 'expirado' }, 401))
      .mockResolvedValueOnce(json({ detail: 'refresh inválido' }, 401))

    await expect(apiFetch('/alerts')).rejects.toBeInstanceOf(ApiError)

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(hooks.onSessionExpired).toHaveBeenCalledOnce()
    expect(hooks.onTokenRefreshed).not.toHaveBeenCalled()
  })

  it.each([
    ['sin red', () => Promise.reject(new TypeError('Failed to fetch')), MENSAJE_SIN_CONEXION],
    [
      'con un 503',
      () => Promise.resolve(json({ detail: 'en mantenimiento' }, 503)),
      'mantenimiento',
    ],
  ])('si la renovación falla %s conserva la sesión', async (_caso, fallo, mensaje) => {
    fetchMock.mockResolvedValueOnce(json({ detail: 'expirado' }, 401)).mockImplementationOnce(fallo)

    await expect(apiFetch('/alerts')).rejects.toThrow(mensaje)

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(hooks.onSessionExpired).not.toHaveBeenCalled()
  })

  it('no intenta refrescar en rutas públicas', async () => {
    fetchMock.mockResolvedValueOnce(json({ detail: 'Credenciales inválidas' }, 401))

    await expect(apiFetch('/auth/login', { method: 'POST', auth: false })).rejects.toMatchObject({
      status: 401,
      message: 'Credenciales inválidas',
    })

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(hooks.onSessionExpired).not.toHaveBeenCalled()
  })

  it('tipa el ProblemDetail del error', async () => {
    fetchMock.mockResolvedValueOnce(
      json({ title: 'Unprocessable', status: 422, detail: 'Datos inválidos', field: 'email' }, 422),
    )

    const error = await apiFetch('/x').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).problem?.field).toBe('email')
    expect((error as ApiError).message).toBe('Datos inválidos')
  })

  it('un error sin cuerpo JSON conserva el status', async () => {
    fetchMock.mockResolvedValueOnce(new Response('boom', { status: 502 }))

    await expect(apiFetch('/x')).rejects.toMatchObject({ status: 502, problem: null })
  })

  it('una respuesta 204 devuelve undefined', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))

    await expect(apiFetch('/x', { method: 'POST' })).resolves.toBeUndefined()
  })
})

describe('refreshAccessToken', () => {
  beforeEach(() => vi.stubGlobal('fetch', fetchMock))
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('las llamadas concurrentes comparten una sola petición', async () => {
    fetchMock.mockResolvedValue(json({ accessToken: 't', expiresAt: 'x' }))

    const [a, b] = await Promise.all([refreshAccessToken(), refreshAccessToken()])

    expect(a).toEqual(b)
    expect(fetchMock).toHaveBeenCalledOnce()
  })
})
