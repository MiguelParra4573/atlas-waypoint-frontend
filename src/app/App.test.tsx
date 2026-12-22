import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { reiniciarRestauracion } from '../features/auth/authService'
import { useSessionStore } from '../features/auth/sessionStore'
import { fetchMock, respuestaJson, sesionDePrueba } from '../features/auth/testing'
import App from './App'

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  reiniciarRestauracion()
  useSessionStore.setState({ status: 'checking', accessToken: null, user: null })
  window.history.pushState({}, '', '/alertas')
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

it('al arrancar restaura la sesión con la cookie antes de decidir', async () => {
  fetchMock.mockResolvedValueOnce(respuestaJson(sesionDePrueba(['VER_OPERACION'])))

  render(<App />)

  expect(screen.getByRole('status')).toBeInTheDocument()
  expect(await screen.findByRole('heading', { name: 'Alertas' })).toBeInTheDocument()
  expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost:8080/auth/refresh')
})

it('sin cookie válida muestra el login', async () => {
  fetchMock.mockResolvedValueOnce(respuestaJson({ detail: 'sin sesión' }, 401))

  render(<App />)

  expect(await screen.findByLabelText('Correo electrónico')).toBeInTheDocument()
})
