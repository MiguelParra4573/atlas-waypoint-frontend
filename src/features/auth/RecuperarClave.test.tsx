import { StrictMode } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import './authService'
import { CrearClavePage } from './CrearClavePage'
import { LoginPage } from './LoginPage'
import { OlvideClavePage } from './OlvideClavePage'
import { useSessionStore } from './sessionStore'
import { fetchMock, respuestaJson, sesionDePrueba } from './testing'

function pantalla(inicial: string) {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <LoginPage /> },
      { path: '/recuperar-contrasena', element: <OlvideClavePage /> },
      { path: '/crear-contrasena', element: <CrearClavePage /> },
    ],
    { initialEntries: [inicial] },
  )
  render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  )
  return router
}

const cuerpo = () => JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as unknown

function pedir(correo: string) {
  fireEvent.change(screen.getByLabelText(/Correo/), { target: { value: correo } })
  fireEvent.click(screen.getByRole('button', { name: 'Enviar enlace' }))
}

function guardar(nueva: string, confirmacion = nueva) {
  fireEvent.change(screen.getByLabelText(/Contraseña nueva/), { target: { value: nueva } })
  fireEvent.change(screen.getByLabelText(/Confirmar/), { target: { value: confirmacion } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }))
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  useSessionStore.getState().clear()
})
afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

describe('pedir el enlace', () => {
  it('se llega desde el login y confirma sin decir si la cuenta existe', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 202 }))
    pantalla('/login')
    fireEvent.click(screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' }))
    pedir(' ana@flota.com ')

    expect(await screen.findByRole('heading', { name: 'Revisa tu correo' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Si ese correo tiene una cuenta activa')
    expect(cuerpo()).toEqual({ email: 'ana@flota.com' })
  })

  it('no envía un correo mal escrito', () => {
    pantalla('/recuperar-contrasena')
    pedir('ana@')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sin servidor de correo muestra a quién acudir', async () => {
    fetchMock.mockResolvedValueOnce(
      respuestaJson({ detail: 'Pide a un administrador que restablezca tu contraseña.' }, 503),
    )
    pantalla('/recuperar-contrasena')
    pedir('ana@flota.com')
    expect(await screen.findByRole('alert')).toHaveTextContent('Pide a un administrador')
  })
})

describe('crear la contraseña con el enlace', () => {
  it('quita el secreto de la dirección, guarda y vuelve al login sin sesión', async () => {
    useSessionStore.getState().setAccessToken(sesionDePrueba(['VER_OPERACION']).accessToken, false)
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))
    const router = pantalla('/crear-contrasena#token=abc_-123')
    expect(router.state.location.hash).toBe('')

    guardar('Nueva-Clave-123')

    expect(await screen.findByText(/Contraseña guardada/)).toBeInTheDocument()
    expect(cuerpo()).toEqual({ token: 'abc_-123', newPassword: 'Nueva-Clave-123' })
    expect(useSessionStore.getState().status).toBe('anonymous')
  })

  it('valida la política y la confirmación antes de enviar', () => {
    pantalla('/crear-contrasena#token=abc')
    guardar('corta', 'otra')
    expect(screen.getByText(/entre 12 y 72 caracteres/)).toBeInTheDocument()
    expect(screen.getByText('La confirmación no coincide')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('con el enlace vencido ofrece pedir otro', async () => {
    fetchMock.mockResolvedValueOnce(respuestaJson({ field: 'token', detail: 'Venció' }, 422))
    pantalla('/crear-contrasena#token=abc')
    guardar('Nueva-Clave-123')
    expect(await screen.findByRole('link', { name: 'Pedir otro enlace' })).toBeInTheDocument()
  })

  it('abrir otro enlace en la misma pestaña usa el secreto nuevo', async () => {
    fetchMock.mockResolvedValueOnce(respuestaJson({ field: 'token', detail: 'Venció' }, 422))
    const router = pantalla('/crear-contrasena#token=viejo')
    guardar('Nueva-Clave-123')
    await screen.findByRole('link', { name: 'Pedir otro enlace' })

    fetchMock.mockReset()
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))
    await act(() => router.navigate('/crear-contrasena#token=nuevo'))
    expect(router.state.location.hash).toBe('')
    guardar('Nueva-Clave-123')

    expect(await screen.findByText(/Contraseña guardada/)).toBeInTheDocument()
    expect(cuerpo()).toEqual({ token: 'nuevo', newPassword: 'Nueva-Clave-123' })
  })

  it('sin secreto en la dirección no muestra el formulario', () => {
    pantalla('/crear-contrasena')
    expect(screen.getByRole('heading', { name: 'Enlace no válido' })).toBeInTheDocument()
  })
})
