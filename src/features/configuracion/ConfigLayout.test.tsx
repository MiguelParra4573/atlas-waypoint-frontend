import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../app/routes'
import { useSessionStore } from '../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../auth/testing'
import { PERFIL } from '../perfil/testing'

// Leaflet necesita un navegador de verdad; las pruebas de la pantalla de geocercas cubren el mapa.
vi.mock('./geocercas/GeocercasMapa', () => ({ GeocercasMapa: () => null }))

vi.mock('react-leaflet', () => ({
  MapContainer: () => null,
  TileLayer: () => null,
  Tooltip: () => null,
  Circle: () => null,
  useMapEvents: () => null,
}))

// El primer `import()` de cada página transforma su código: con la máquina cargada tarda más de 1 s.
configure({ asyncUtilTimeout: 5000 })

/** Abre la ruta y espera a que terminen de descargar el layout y la página. */
async function abrir(ruta: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [ruta] })} />
    </QueryClientProvider>,
  )
  await waitFor(() => expect(screen.queryByText('Cargando página…')).not.toBeInTheDocument())
}

function iniciarSesion(permisos: string[], rol = 'ADMIN') {
  useSessionStore.getState().setAccessToken(jwtDePrueba(permisos, rol))
}

const TODOS = ['GESTIONAR_USUARIOS', 'GESTIONAR_FLOTA', 'GESTIONAR_GEOCERCAS', 'GESTIONAR_ENTREGAS']

describe('Configuración', () => {
  beforeEach(() => {
    useSessionStore.getState().clear()
    // Las pantallas de flota cargan su lista al abrirse: aquí basta una página vacía.
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation((entrada) =>
      Promise.resolve(
        respuestaJson(
          String(entrada).endsWith('/auth/me')
            ? PERFIL
            : { items: [], page: 0, size: 200, total: 0 },
        ),
      ),
    )
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('la cabecera lleva la marca, la etiqueta y el retorno a la operación', async () => {
    iniciarSesion(TODOS, 'ADMIN')

    await abrir('/configuracion/usuarios')

    const cabecera = within(document.querySelector<HTMLElement>('.cfg__cab')!)
    expect(cabecera.getByText('Atlas Waypoint')).toBeInTheDocument()
    expect(cabecera.getByText('Configuración')).toBeInTheDocument()
    expect(cabecera.getByRole('link', { name: 'Volver a la operación' })).toHaveAttribute(
      'href',
      '/flota',
    )
    expect(cabecera.queryByRole('button', { name: /menú de usuario/ })).not.toBeInTheDocument()
  })

  it('el menú lateral no repite el título y lleva el perfil al pie, fuera de la lista', async () => {
    iniciarSesion(TODOS, 'ADMIN')

    await abrir('/configuracion/usuarios')

    const perfil = await screen.findByRole('button', {
      name: 'Ana Núñez, Jefatura de bodega, menú de usuario',
    })
    expect(perfil).toHaveTextContent('Ana Núñez')
    expect(perfil).toHaveTextContent('Jefatura de bodega')
    const lista = screen.getByRole('navigation', { name: 'Configuración' })
    expect(lista).not.toContainElement(perfil)
    expect(document.getElementById('cfg-menu')).toContainElement(perfil)
    expect(screen.queryByRole('heading', { name: 'Configuración' })).not.toBeInTheDocument()
    expect(screen.queryByText('Parámetros de la operación')).not.toBeInTheDocument()
  })

  it('el menú agrupa las secciones y marca la actual', async () => {
    iniciarSesion(TODOS)

    await abrir('/configuracion/conductores')

    const menu = within(screen.getByRole('navigation', { name: 'Configuración' }))
    expect(menu.getAllByRole('group').map((g) => g.getAttribute('aria-label'))).toEqual([
      'Acceso',
      'Flota',
      'Zonas',
      'Operación',
    ])
    expect(menu.getAllByRole('link').map((l) => l.textContent)).toEqual([
      'Usuarios',
      'Roles y permisos',
      'Auditoría',
      'Vehículos',
      'Conductores',
      'Tipos de vehículo',
      'Dispositivos GPS',
      'Geocercas',
      'Puntos de entrega',
      'Centros de distribución',
      'Entregas',
      'Plantillas de ventana',
    ])
    expect(menu.getByRole('link', { name: 'Conductores' })).toHaveAttribute('aria-current', 'page')
    expect(menu.getByRole('link', { name: 'Geocercas' })).toHaveAttribute(
      'href',
      '/configuracion/geocercas',
    )
  })

  it('cada ítem del menú aparece solo con su permiso', async () => {
    iniciarSesion(['GESTIONAR_FLOTA'])

    await abrir('/configuracion/vehiculos')

    const menu = within(screen.getByRole('navigation', { name: 'Configuración' }))
    expect(menu.getAllByRole('link').map((l) => l.textContent)).toEqual([
      'Vehículos',
      'Conductores',
      'Tipos de vehículo',
      'Dispositivos GPS',
    ])
    expect(menu.queryByRole('group', { name: 'Acceso' })).not.toBeInTheDocument()
  })

  it('/configuracion redirige a la primera sección permitida', async () => {
    iniciarSesion(['GESTIONAR_ENTREGAS', 'GESTIONAR_FLOTA'])

    await abrir('/configuracion')

    expect(await screen.findByRole('heading', { name: 'Vehículos', level: 1 })).toBeInTheDocument()
  })

  it('sin ningún permiso de gestión muestra prohibido, sin menú', async () => {
    iniciarSesion(['VER_OPERACION'])

    await abrir('/configuracion')

    expect(screen.getByRole('alert')).toHaveTextContent('No tienes permiso')
    expect(screen.queryByRole('navigation', { name: 'Configuración' })).not.toBeInTheDocument()
  })

  it('una sección sin su permiso muestra prohibido aunque otras sí se abran', async () => {
    iniciarSesion(['GESTIONAR_FLOTA'])

    await abrir('/configuracion/usuarios')

    expect(screen.getByRole('alert')).toHaveTextContent('No tienes permiso')
    expect(screen.queryByRole('heading', { name: 'Usuarios' })).not.toBeInTheDocument()
  })

  it('una ruta desconocida bajo /configuracion muestra no encontrada', async () => {
    iniciarSesion(TODOS)

    await abrir('/configuracion/nada')

    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })

  it.each([
    ['usuarios', 'Acceso', 'Usuarios'],
    ['roles', 'Acceso', 'Roles y permisos'],
    ['vehiculos', 'Flota', 'Vehículos'],
    ['conductores', 'Flota', 'Conductores'],
    ['geocercas', 'Zonas', 'Geocercas'],
    ['puntos-de-entrega', 'Zonas', 'Puntos de entrega'],
    ['entregas', 'Operación', 'Entregas'],
  ])(
    '/configuracion/%s muestra su página con título y migas de pan',
    async (ruta, grupo, titulo) => {
      iniciarSesion(TODOS)

      await abrir(`/configuracion/${ruta}`)

      expect(screen.getByRole('heading', { name: titulo, level: 1 })).toBeInTheDocument()
      expect(screen.getByRole('navigation', { name: 'Migas de pan' })).toHaveTextContent(
        `Configuración / ${grupo} / ${titulo}`,
      )
    },
  )

  describe('menú de secciones en pantalla estrecha', () => {
    const boton = () => screen.getByRole('button', { name: /^Secciones/ })
    const contenido = () => screen.getByRole('main')

    async function abrirMenu() {
      iniciarSesion(TODOS)
      await abrir('/configuracion/vehiculos')
      fireEvent.click(boton())
    }

    function esperarCerrado() {
      expect(boton()).toHaveAttribute('aria-expanded', 'false')
      expect(contenido()).not.toHaveAttribute('inert')
      expect(boton()).toHaveFocus()
    }

    it('el botón muestra la sección actual y controla el panel', async () => {
      iniciarSesion(TODOS)
      await abrir('/configuracion/vehiculos')

      expect(boton()).toHaveTextContent('Vehículos')
      expect(boton()).toHaveAttribute('aria-expanded', 'false')
      const panel = document.getElementById(boton().getAttribute('aria-controls')!)
      expect(panel).toContainElement(screen.getByRole('navigation', { name: 'Configuración' }))
      expect(panel).toContainElement(screen.getByRole('button', { name: /menú de usuario/ }))
    })

    it.each(['en una opción', 'en el botón'])(
      'Escape con el foco %s del perfil cierra solo su menú, no el panel',
      async (donde) => {
        await abrirMenu()
        const perfil = screen.getByRole('button', { name: /menú de usuario/ })
        fireEvent.click(perfil)
        if (donde === 'en el botón') perfil.focus()

        fireEvent.keyDown(document.activeElement!, { key: 'Escape' })

        expect(screen.queryByRole('menu')).not.toBeInTheDocument()
        expect(boton()).toHaveAttribute('aria-expanded', 'true')
        expect(perfil).toHaveFocus()
      },
    )

    it('al abrir, el foco entra al menú y lo de detrás queda inerte', async () => {
      await abrirMenu()

      expect(boton()).toHaveAttribute('aria-expanded', 'true')
      expect(screen.getByRole('button', { name: 'Cerrar secciones' })).toHaveFocus()
      expect(contenido()).toHaveAttribute('inert')
      expect(document.querySelector('.cfg__cab')).toHaveAttribute('inert')
      expect(boton().parentElement).toHaveAttribute('inert')
    })

    it.each([
      [
        'el botón de cierre',
        () => fireEvent.click(screen.getByRole('button', { name: 'Cerrar secciones' })),
      ],
      ['Escape', () => fireEvent.keyDown(document.activeElement!, { key: 'Escape' })],
      ['un toque fuera', () => fireEvent.click(document.querySelector('.cfg__velo')!)],
    ])('se cierra con %s y el foco vuelve al botón', async (_via, cerrar) => {
      await abrirMenu()

      cerrar()

      esperarCerrado()
    })

    it('elegir una sección navega, cierra el menú y actualiza el botón', async () => {
      await abrirMenu()

      fireEvent.click(screen.getByRole('link', { name: 'Conductores' }))

      expect(
        await screen.findByRole('heading', { name: 'Conductores', level: 1 }),
      ).toBeInTheDocument()
      expect(boton()).toHaveTextContent('Conductores')
      esperarCerrado()
    })

    it('elegir la sección ya abierta también lo cierra', async () => {
      await abrirMenu()

      fireEvent.click(screen.getByRole('link', { name: 'Vehículos' }))

      esperarCerrado()
    })

    it('se cierra al ensanchar la ventana por encima del corte', async () => {
      let alCambiar: (e: { matches: boolean }) => void = () => {}
      vi.stubGlobal('matchMedia', () => ({
        addEventListener: (_: string, escucha: typeof alCambiar) => (alCambiar = escucha),
        removeEventListener: () => {},
      }))
      await abrirMenu()

      act(() => alCambiar({ matches: false }))

      expect(boton()).toHaveAttribute('aria-expanded', 'false')
      expect(contenido()).not.toHaveAttribute('inert')
    })
  })

  it('cerrar sesión vuelve al login', async () => {
    iniciarSesion(TODOS)
    await abrir('/configuracion/vehiculos')

    fireEvent.click(screen.getByRole('button', { name: /menú de usuario/ }))
    expect(screen.getByRole('menuitem', { name: 'Torre de control' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }))

    expect(await screen.findByLabelText('Correo')).toBeInTheDocument()
  })
})
