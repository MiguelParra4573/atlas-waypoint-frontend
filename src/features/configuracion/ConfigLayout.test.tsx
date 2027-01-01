import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../app/routes'
import { useSessionStore } from '../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../auth/testing'
import { PERFIL } from '../perfil/testing'
import { CLAVE_GRUPOS } from './useGruposContraidos'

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
  const router = createMemoryRouter(routes, { initialEntries: [ruta] })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  await waitFor(() => expect(screen.queryByText('Cargando página…')).not.toBeInTheDocument())
  return router
}

function iniciarSesion(permisos: string[], rol = 'ADMIN') {
  useSessionStore.getState().setAccessToken(jwtDePrueba(permisos, rol))
}

const TODOS = ['GESTIONAR_USUARIOS', 'GESTIONAR_FLOTA', 'GESTIONAR_GEOCERCAS', 'GESTIONAR_ENTREGAS']

describe('Configuración', () => {
  beforeEach(() => {
    useSessionStore.getState().clear()
    localStorage.clear()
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
      'Horario de trabajo',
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

  describe('grupos plegables', () => {
    const grupo = (nombre: string) => screen.getByRole('button', { name: new RegExp(`^${nombre}`) })
    const opcion = (nombre: string) => screen.queryByRole('link', { name: nombre })
    const estado = () =>
      ['Acceso', 'Flota', 'Zonas', 'Operación'].map((g) => grupo(g).getAttribute('aria-expanded'))
    const guardado = () => JSON.parse(localStorage.getItem(CLAVE_GRUPOS) ?? 'null') as unknown

    it('la primera vez están todos abiertos y cada botón controla sus opciones', async () => {
      iniciarSesion(TODOS)

      await abrir('/configuracion/vehiculos')

      expect(estado()).toEqual(['true', 'true', 'true', 'true'])
      const opciones = document.getElementById(grupo('Flota').getAttribute('aria-controls')!)
      expect(opciones).toContainElement(opcion('Conductores'))
      expect(opciones).not.toContainElement(opcion('Usuarios'))
    })

    it('contraer oculta las opciones, se recuerda, y se puede volver a abrir', async () => {
      iniciarSesion(TODOS)
      await abrir('/configuracion/vehiculos')

      fireEvent.click(grupo('Acceso'))

      expect(grupo('Acceso')).toHaveAttribute('aria-expanded', 'false')
      expect(opcion('Usuarios')).not.toBeInTheDocument()
      expect(opcion('Vehículos')).toBeInTheDocument()
      expect(guardado()).toEqual(['acceso'])

      fireEvent.click(grupo('Acceso'))

      expect(opcion('Usuarios')).toBeInTheDocument()
      expect(guardado()).toEqual([])
    })

    it('al volver a entrar respeta lo recordado', async () => {
      localStorage.setItem(CLAVE_GRUPOS, JSON.stringify(['acceso', 'zonas']))
      iniciarSesion(TODOS)

      await abrir('/configuracion/vehiculos')

      expect(estado()).toEqual(['false', 'true', 'false', 'true'])
    })

    it.each(['no es json', '{"acceso":true}', 'null', '"acceso"', '[1,null,{}]'])(
      'con %s guardado abre todos',
      async (basura) => {
        localStorage.setItem(CLAVE_GRUPOS, basura)
        iniciarSesion(TODOS)

        await abrir('/configuracion/vehiculos')

        expect(estado()).toEqual(['true', 'true', 'true', 'true'])
      },
    )

    it('funciona aunque el almacenamiento falle al leer y al escribir', async () => {
      const fallar = () => {
        throw new DOMException('bloqueado', 'SecurityError')
      }
      const leer = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(fallar)
      const escribir = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(fallar)
      iniciarSesion(TODOS)
      await abrir('/configuracion/vehiculos')

      fireEvent.click(grupo('Zonas'))

      expect(grupo('Zonas')).toHaveAttribute('aria-expanded', 'false')
      expect(escribir).toHaveBeenCalled()
      leer.mockRestore()
      escribir.mockRestore()
    })

    it('el grupo de la pantalla a la que se llega se abre solo', async () => {
      localStorage.setItem(CLAVE_GRUPOS, JSON.stringify(['flota', 'zonas']))
      iniciarSesion(TODOS)

      const router = await abrir('/configuracion/vehiculos')

      expect(estado()).toEqual(['true', 'true', 'false', 'true'])

      await act(() => router.navigate('/configuracion/geocercas'))

      expect(grupo('Zonas')).toHaveAttribute('aria-expanded', 'true')
      expect(guardado()).toEqual([])
    })

    it('contraer el grupo actual se respeta y el botón dice que ahí está la pantalla', async () => {
      iniciarSesion(TODOS)
      await abrir('/configuracion/conductores')
      expect(grupo('Flota')).toHaveAccessibleName('Flota')

      fireEvent.click(grupo('Flota'))

      expect(grupo('Flota')).toHaveAttribute('aria-expanded', 'false')
      expect(grupo('Flota')).toHaveAccessibleName('Flota Estás en Conductores')
      expect(opcion('Conductores')).not.toBeInTheDocument()
      fireEvent.click(grupo('Zonas'))
      expect(grupo('Flota')).toHaveAttribute('aria-expanded', 'false')
      expect(grupo('Zonas')).toHaveAccessibleName('Zonas')
    })

    it('solo hay botones de los grupos que la sesión puede abrir', async () => {
      iniciarSesion(['GESTIONAR_FLOTA'])

      await abrir('/configuracion/vehiculos')

      const lista = within(screen.getByRole('navigation', { name: 'Configuración' }))
      expect(lista.getAllByRole('button').map((b) => b.textContent)).toEqual(['Flota'])
    })
  })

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
      expect(boton()).toHaveAccessibleName('Secciones Vehículos')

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

    it('Escape en «Mi perfil» cierra la ventana y deja abierto el panel', async () => {
      await abrirMenu()
      const perfil = screen.getByRole('button', { name: /menú de usuario/ })
      fireEvent.click(perfil)
      fireEvent.click(screen.getByRole('menuitem', { name: 'Mi perfil' }))

      fireEvent.keyDown(screen.getByRole('dialog', { name: 'Mi perfil' }), { key: 'Escape' })

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(boton()).toHaveAttribute('aria-expanded', 'true')
      expect(perfil).toHaveFocus()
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
