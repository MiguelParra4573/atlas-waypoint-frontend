import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { configure, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '../features/auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../features/auth/testing'
import { routes } from './routes'

// El primer `import()` de cada página transforma su código: con la máquina cargada tarda más de 1 s.
configure({ asyncUtilTimeout: 5000 })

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
    fetchMock.mockImplementation((url) =>
      Promise.resolve(
        respuestaJson(
          String(url).includes('/workdays') ? [] : { items: [], page: 0, size: 20, total: 0 },
        ),
      ),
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
    ['/jornadas', 'Jornadas'],
  ])('con VER_OPERACION muestra %s', async (ruta, titulo) => {
    iniciarSesion('VER_OPERACION')

    abrir(ruta)

    expect(await screen.findByRole('heading', { name: titulo })).toBeInTheDocument()
  })

  it('una ruta de reparto se lee con el mismo permiso que la lista', async () => {
    iniciarSesion('VER_OPERACION')
    fetchMock.mockImplementation(() => Promise.resolve(respuestaJson({}, 404)))

    abrir('/jornadas/j1')

    expect(await screen.findByRole('heading', { name: 'Esta ruta no existe' })).toBeInTheDocument()
  })

  it.each(['/jornadas/j1/hoja', '/jornadas/hojas?dia=2027-01-04'])(
    'la hoja %s se lee con el mismo permiso, sin el menú de la aplicación',
    async (ruta) => {
      iniciarSesion('VER_OPERACION')
      fetchMock.mockImplementation((url) =>
        Promise.resolve(
          String(url).includes('/workdays/') ? respuestaJson({}, 404) : respuestaJson([]),
        ),
      )

      abrir(ruta)

      expect(await screen.findByRole('link', { name: /^Volver a/ })).toBeInTheDocument()
      expect(screen.queryByRole('navigation', { name: 'Principal' })).not.toBeInTheDocument()
    },
  )

  it.each(['/jornadas/j1/hoja', '/jornadas/hojas'])('sin permiso no se ve %s', (ruta) => {
    iniciarSesion('RECONOCER_ALERTAS')

    abrir(ruta)

    expect(screen.getByRole('alert')).toHaveTextContent('No tienes permiso')
  })

  it('planificar jornadas exige poder gestionar entregas', async () => {
    iniciarSesion('VER_OPERACION')
    abrir('/jornadas/planificar')

    expect(screen.getByRole('alert')).toHaveTextContent('No tienes permiso')
  })

  it('con GESTIONAR_ENTREGAS abre la planificación', async () => {
    iniciarSesion('GESTIONAR_ENTREGAS')
    abrir('/jornadas/planificar')

    expect(await screen.findByRole('heading', { name: 'Planificar jornadas' })).toBeInTheDocument()
  })

  it('la raíz lleva a la flota', async () => {
    iniciarSesion('VER_OPERACION')

    abrir('/')

    expect(await screen.findByRole('heading', { name: 'Torre de control' })).toBeInTheDocument()
  })

  it('una ruta desconocida con sesión muestra no encontrada', () => {
    iniciarSesion('VER_OPERACION')

    abrir('/nada')

    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })

  it('cerrar sesión vuelve al login', async () => {
    iniciarSesion('VER_OPERACION')
    abrir('/flota')

    fireEvent.click(screen.getByRole('button', { name: /menú de usuario/ }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }))

    expect(await screen.findByLabelText('Correo')).toBeInTheDocument()
    expect(useSessionStore.getState().accessToken).toBeNull()
  })
})
