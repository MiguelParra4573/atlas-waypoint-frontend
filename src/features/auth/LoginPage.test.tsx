import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { restoreSession, reiniciarRestauracion } from './authService'
import { LoginPage } from './LoginPage'
import { useSessionStore } from './sessionStore'
import { fetchMock, respuestaJson, sesionDePrueba } from './testing'

function pantalla() {
  render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/flota" element={<h1>Flota</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

function rellenar(email: string, password: string) {
  fireEvent.change(screen.getByLabelText('Correo'), { target: { value: email } })
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }))
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    useSessionStore.getState().clear()
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('con credenciales válidas guarda la sesión y va a la flota', async () => {
    fetchMock.mockResolvedValueOnce(respuestaJson(sesionDePrueba(['VER_OPERACION'])))
    pantalla()

    rellenar('  ana@waypoint.test ', 'secreta')

    expect(await screen.findByRole('heading', { name: 'Flota' })).toBeInTheDocument()
    expect(useSessionStore.getState().status).toBe('authenticated')
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost:8080/auth/login')
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(
      JSON.stringify({ email: 'ana@waypoint.test', password: 'secreta' }),
    )
  })

  it('con la contraseña temporal vencida pide otra, sin intentar renovar la sesión', async () => {
    fetchMock.mockResolvedValueOnce(
      respuestaJson({ code: 'TEMPORARY_PASSWORD_EXPIRED', detail: 'Venció' }, 401),
    )
    pantalla()

    rellenar('ana@waypoint.test', 'temporal')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tu contraseña temporal venció. Usa «¿Olvidaste tu contraseña?» para crear otra.',
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('muestra el error de credenciales y deja reintentar', async () => {
    fetchMock.mockResolvedValueOnce(respuestaJson({ detail: 'Credenciales inválidas' }, 401))
    pantalla()

    rellenar('ana@waypoint.test', 'mala')

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos.')
    expect(screen.getByRole('button', { name: 'Ingresar' })).toBeEnabled()
    expect(useSessionStore.getState().status).toBe('anonymous')
  })

  it('muestra un mensaje genérico si no hay red', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    pantalla()

    rellenar('ana@waypoint.test', 'x')

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo iniciar sesión')
  })

  it('bloquea el botón mientras envía', async () => {
    fetchMock.mockReturnValueOnce(new Promise(() => undefined))
    pantalla()

    rellenar('ana@waypoint.test', 'x')

    expect(await screen.findByRole('button', { name: 'Ingresando…' })).toBeDisabled()
  })

  it('con sesión activa redirige fuera del login', async () => {
    useSessionStore.getState().setAccessToken(sesionDePrueba(['VER_OPERACION']).accessToken)
    pantalla()

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Flota' })).toBeInTheDocument())
  })
})

describe('restoreSession', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    reiniciarRestauracion()
    useSessionStore.setState({ status: 'checking', accessToken: null, user: null })
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('con la cookie viva abre la sesión sin pasar por el login', async () => {
    fetchMock.mockResolvedValueOnce(respuestaJson(sesionDePrueba(['VER_OPERACION'])))

    await restoreSession()

    expect(useSessionStore.getState().status).toBe('authenticated')
  })

  it('sin cookie válida queda anónimo y no reintenta', async () => {
    fetchMock.mockResolvedValueOnce(respuestaJson({ detail: 'sin sesión' }, 401))

    await Promise.all([restoreSession(), restoreSession()])

    expect(useSessionStore.getState().status).toBe('anonymous')
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('ante un 429 cuenta regresiva desde Retry-After y deshabilita el botón', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 429, code: 'RATE_LIMITED' }), {
          status: 429,
          headers: { 'Content-Type': 'application/problem+json', 'Retry-After': '3' },
        }),
      )
      pantalla()
      rellenar('ana@waypoint.test', 'x')
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Demasiados intentos. Prueba de nuevo en 3 s',
      )
      expect(screen.getByRole('button', { name: 'Ingresar' })).toBeDisabled()
      await vi.advanceTimersByTimeAsync(1000)
      await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('en 2 s'))
      await waitFor(() => expect(screen.getByRole('button', { name: 'Ingresar' })).toBeEnabled(), {
        timeout: 4000,
      })
    } finally {
      vi.useRealTimers()
    }
  })

  it('limita el correo y la contraseña al máximo de la API', () => {
    pantalla()

    expect(screen.getByLabelText('Correo')).toHaveAttribute('maxlength', '254')
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('maxlength', '72')
  })
})
