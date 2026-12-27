import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFlotaStore } from '../features/flota/flotaStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../features/auth/testing'
import { useSessionStore } from '../features/auth/sessionStore'
import { PERFIL } from '../features/perfil/testing'
import { AppLayout } from './AppLayout'

function abrir(ruta: string) {
  const router = createMemoryRouter(
    [
      {
        element: <AppLayout />,
        children: [
          { path: 'flota', element: <h1>Torre</h1> },
          { path: 'alertas', element: <h1>Alertas</h1> },
        ],
      },
    ],
    { initialEntries: [ruta] },
  )
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

describe('AppLayout', () => {
  beforeEach(() => {
    useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION'], 'SUPERVISOR'))
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation(() => Promise.resolve(respuestaJson(PERFIL)))
  })
  afterEach(() => {
    useSessionStore.getState().clear()
    useFlotaStore.getState().reiniciar()
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('muestra la navegación y el cargo del usuario', async () => {
    abrir('/alertas')

    expect(screen.getByRole('link', { name: 'Torre de control' })).toHaveAttribute('href', '/flota')
    expect(screen.getByRole('link', { name: 'Alertas' })).toHaveAttribute('aria-current', 'page')
    expect(await screen.findByText('Jefatura de bodega')).toBeInTheDocument()
    expect(screen.getByText('Ana Núñez')).toBeInTheDocument()
  })

  it('las acciones sueltas de la cuenta quedan dentro del menú de usuario', () => {
    abrir('/alertas')

    expect(screen.queryByRole('link', { name: 'Cambiar contraseña' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /menú de usuario/ }))
    expect(screen.getByRole('menuitem', { name: 'Cambiar contraseña' })).toHaveAttribute(
      'href',
      '/cambiar-clave',
    )
    expect(screen.getByRole('menuitem', { name: 'Cerrar sesión' })).toBeInTheDocument()
  })

  it('en la torre indica el estado del stream', () => {
    abrir('/flota')

    expect(screen.getByRole('status')).toHaveTextContent('CONECTANDO')
    act(() => useFlotaStore.getState().setConexion('conectado'))
    expect(screen.getByRole('status')).toHaveTextContent('EN VIVO')
    act(() => useFlotaStore.getState().setConexion('reconectando'))
    expect(screen.getByRole('status')).toHaveTextContent('RECONECTANDO')
  })

  it('fuera de la torre no hay indicador de stream', () => {
    abrir('/alertas')

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('sin permisos de gestión no muestra el enlace a Configuración', () => {
    abrir('/flota')

    expect(screen.queryByRole('link', { name: 'Configuración' })).not.toBeInTheDocument()
  })

  it('con algún permiso de gestión muestra el enlace a Configuración', () => {
    useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION', 'GESTIONAR_ENTREGAS']))

    abrir('/flota')

    expect(screen.getByRole('link', { name: 'Configuración' })).toHaveAttribute(
      'href',
      '/configuracion',
    )
  })
})
