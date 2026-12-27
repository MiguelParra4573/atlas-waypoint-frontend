import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import './authService'
import { CambiarClavePage } from './CambiarClavePage'
import { LoginPage } from './LoginPage'
import { RequireAuth } from './RequireAuth'
import { useSessionStore } from './sessionStore'
import { fetchMock, respuestaJson, sesionDePrueba } from './testing'
import { apiFetch } from '../../shared/api/http'

function pantalla(inicial = '/cambiar-clave') {
  render(
    <MemoryRouter initialEntries={[inicial]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/cambiar-clave" element={<CambiarClavePage />} />
        <Route element={<RequireAuth />}>
          <Route path="/flota" element={<h1>Flota</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

function llenar(actual: string, nueva: string, confirmacion: string) {
  fireEvent.change(screen.getByLabelText(/Contraseña actual/), { target: { value: actual } })
  fireEvent.change(screen.getByLabelText(/Contraseña nueva/), { target: { value: nueva } })
  fireEvent.change(screen.getByLabelText(/Confirmar contraseña/), {
    target: { value: confirmacion },
  })
}

describe('cambio de contraseña', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    useSessionStore.getState().clear()
    useSessionStore.getState().setAccessToken(sesionDePrueba(['VER_OPERACION']).accessToken, true)
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('con la marca obligatoria, las rutas protegidas redirigen a la pantalla', async () => {
    pantalla('/flota')
    expect(await screen.findByRole('heading', { name: 'Cambiar contraseña' })).toBeInTheDocument()
  })

  it('valida la política y la confirmación antes de enviar', () => {
    pantalla()
    llenar('Actual-1234567', 'corta', 'otra')
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))

    expect(screen.getByText(/entre 12 y 72 caracteres/)).toBeInTheDocument()
    expect(screen.getByText('La confirmación no coincide')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rechaza una nueva igual a la actual', () => {
    pantalla()
    llenar('Misma-Clave-123', 'Misma-Clave-123', 'Misma-Clave-123')
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))
    expect(screen.getByText(/distinta de la actual/)).toBeInTheDocument()
  })

  it('al guardar (204) la sesión queda cerrada y vuelve al login con aviso', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))
    pantalla()
    llenar('Actual-1234567', 'Nueva-Clave-123', 'Nueva-Clave-123')
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))

    expect(await screen.findByText(/Contraseña actualizada/)).toBeInTheDocument()
    expect(useSessionStore.getState().status).toBe('anonymous')
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost:8080/auth/password')
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(
      JSON.stringify({ currentPassword: 'Actual-1234567', newPassword: 'Nueva-Clave-123' }),
    )
  })

  it('muestra el 422 del backend bajo la contraseña actual', async () => {
    fetchMock.mockResolvedValueOnce(
      respuestaJson(
        { status: 422, field: 'currentPassword', detail: 'Contraseña incorrecta' },
        422,
      ),
    )
    pantalla()
    llenar('Actual-1234567', 'Nueva-Clave-123', 'Nueva-Clave-123')
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))

    expect(await screen.findByText('Contraseña incorrecta')).toBeInTheDocument()
    expect(useSessionStore.getState().status).toBe('authenticated')
  })

  it('con la temporal vencida explica el motivo sin intentar renovar la sesión', async () => {
    fetchMock.mockResolvedValueOnce(
      respuestaJson(
        {
          status: 401,
          code: 'TEMPORARY_PASSWORD_EXPIRED',
          detail: 'Tu contraseña temporal venció',
        },
        401,
      ),
    )
    pantalla()
    llenar('Actual-1234567', 'Nueva-Clave-123', 'Nueva-Clave-123')
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))

    expect(await screen.findByText('Tu contraseña temporal venció')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('un 403 PASSWORD_CHANGE_REQUIRED marca la sesión para cambiar la clave', async () => {
    useSessionStore.getState().setAccessToken(sesionDePrueba(['VER_OPERACION']).accessToken)
    fetchMock.mockResolvedValueOnce(
      respuestaJson({ status: 403, code: 'PASSWORD_CHANGE_REQUIRED' }, 403),
    )

    await expect(apiFetch('/vehicles')).rejects.toBeTruthy()

    await waitFor(() => expect(useSessionStore.getState().mustChangePassword).toBe(true))
  })

  it('el login guarda mustChangePassword de la respuesta', () => {
    useSessionStore.getState().setAccessToken(sesionDePrueba([]).accessToken, true)
    expect(useSessionStore.getState().mustChangePassword).toBe(true)
    useSessionStore.getState().clear()
    expect(useSessionStore.getState().mustChangePassword).toBe(false)
  })

  it('las tres contraseñas admiten hasta 72 caracteres', () => {
    pantalla()

    for (const etiqueta of [/Contraseña actual/, /Contraseña nueva/, /Confirmar contraseña/]) {
      expect(screen.getByLabelText(etiqueta)).toHaveAttribute('maxlength', '72')
    }
  })
})
