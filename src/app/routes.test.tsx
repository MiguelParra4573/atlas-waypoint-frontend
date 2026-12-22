import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '../features/auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../features/auth/testing'
import { routes } from './routes'

function abrir(ruta: string) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [ruta] })} />
    </QueryClientProvider>,
  )
}

function iniciarSesion(...permisos: string[]) {
  useSessionStore.getState().setAccessToken(jwtDePrueba(permisos))
}

describe('rutas protegidas', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation(() =>
      Promise.resolve(respuestaJson({ items: [], page: 0, size: 20, total: 0 })),
    )
    useSessionStore.getState().clear()
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('sin sesión redirige a /login', async () => {
    abrir('/flota')

    expect(await screen.findByLabelText('Correo')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Principal' })).not.toBeInTheDocument()
  })

  it('mientras comprueba la sesión no redirige ni muestra la página', () => {
    useSessionStore.setState({ status: 'checking' })

    abrir('/flota')

    expect(screen.getByRole('status')).toHaveTextContent('Cargando sesión')
  })

  it('sin el permiso muestra prohibido', () => {
    iniciarSesion('RECONOCER_ALERTAS')

    abrir('/alertas')

    expect(screen.getByRole('alert')).toHaveTextContent('No tienes permiso')
    expect(screen.queryByRole('heading', { name: 'Alertas' })).not.toBeInTheDocument()
  })

  it.each([
    ['/flota', 'Torre de control'],
    ['/alertas', 'Alertas'],
  ])('con VER_OPERACION muestra %s', (ruta, titulo) => {
    iniciarSesion('VER_OPERACION')

    abrir(ruta)

    expect(screen.getByRole('heading', { name: titulo })).toBeInTheDocument()
  })

  it('la raíz lleva a la flota', () => {
    iniciarSesion('VER_OPERACION')

    abrir('/')

    expect(screen.getByRole('heading', { name: 'Torre de control' })).toBeInTheDocument()
  })

  it('una ruta desconocida con sesión muestra no encontrada', () => {
    iniciarSesion('VER_OPERACION')

    abrir('/nada')

    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })

  it('cerrar sesión vuelve al login', async () => {
    iniciarSesion('VER_OPERACION')
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 200 }))
    abrir('/flota')

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))

    expect(await screen.findByLabelText('Correo')).toBeInTheDocument()
    expect(useSessionStore.getState().accessToken).toBeNull()
  })
})
