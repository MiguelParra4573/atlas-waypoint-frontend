import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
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

  it('el riel lleva las tres pantallas y marca la actual', () => {
    abrir('/alertas')

    const nav = within(screen.getByRole('navigation', { name: 'Principal' }))
    expect(nav.getAllByRole('link')).toHaveLength(3)
    expect(nav.getByRole('link', { name: 'Jornadas' })).toHaveAttribute('href', '/jornadas')
    expect(nav.getByRole('link', { name: 'Torre de control' })).toHaveAttribute('href', '/flota')
    expect(nav.getByRole('link', { name: 'Alertas' })).toHaveAttribute('aria-current', 'page')
  })

  it('el perfil muestra las iniciales; nombre y cargo se leen al desplegarlo', async () => {
    abrir('/alertas')

    const perfil = await screen.findByRole('button', {
      name: 'Ana Núñez, Jefatura de bodega, menú de usuario',
    })
    expect(perfil).toHaveTextContent(/^AN$/)
    expect(screen.queryByText('Jefatura de bodega')).not.toBeInTheDocument()

    fireEvent.click(perfil)

    expect(screen.getByText('Ana Núñez')).toBeInTheDocument()
    expect(screen.getByText('Jefatura de bodega')).toBeInTheDocument()
  })

  it('el menú del perfil se maneja con el teclado desde el riel', () => {
    abrir('/alertas')
    const perfil = screen.getByRole('button', { name: /menú de usuario/ })

    fireEvent.keyDown(perfil, { key: 'ArrowUp' })
    expect(screen.getByRole('menuitem', { name: 'Cerrar sesión' })).toHaveFocus()
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(perfil).toHaveFocus()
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

  it('sin permisos de gestión no ofrece Configuración en ningún sitio', () => {
    abrir('/flota')

    expect(screen.queryByRole('link', { name: 'Configuración' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /menú de usuario/ }))
    expect(screen.queryByRole('menuitem', { name: 'Configuración' })).not.toBeInTheDocument()
  })

  it('con algún permiso de gestión, Configuración está solo en el menú del perfil', () => {
    useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION', 'GESTIONAR_ENTREGAS']))

    abrir('/flota')

    expect(screen.queryByRole('link', { name: 'Configuración' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /menú de usuario/ }))
    expect(screen.getByRole('menuitem', { name: 'Configuración' })).toHaveAttribute(
      'href',
      '/configuracion',
    )
  })
})
