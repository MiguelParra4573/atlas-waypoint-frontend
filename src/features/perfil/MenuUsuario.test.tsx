import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../auth/testing'
import { MenuUsuario } from './MenuUsuario'
import { PERFIL } from './testing'

let perfil: () => Promise<Response>

function montar(ruta = '/flota', compacto = false) {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <>
            <MenuUsuario compacto={compacto} />
            <p>Fuera del menú</p>
          </>
        ),
      },
      { path: '/login', element: <h1>Ingreso</h1> },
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
  return router
}

const boton = () => screen.getByRole('button', { name: /menú de usuario/ })
const item = (nombre: string) => screen.getByRole('menuitem', { name: nombre })
const nombres = () => screen.getAllByRole('menuitem').map((i) => i.textContent)
const tecla = (key: string) => fireEvent.keyDown(document.activeElement ?? document.body, { key })

async function conPerfil() {
  await screen.findByRole('button', { name: /Ana Núñez/ })
}

function iniciarSesion(...permisos: string[]) {
  useSessionStore.getState().setAccessToken(jwtDePrueba(permisos, 'JEFE_BODEGA'))
}

describe('MenuUsuario', () => {
  beforeEach(() => {
    iniciarSesion('VER_OPERACION', 'GESTIONAR_FLOTA')
    perfil = () => Promise.resolve(respuestaJson(PERFIL))
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation((entrada) =>
      String(entrada).endsWith('/auth/me')
        ? perfil()
        : Promise.resolve(new Response(null, { status: 200 })),
    )
  })
  afterEach(() => {
    useSessionStore.getState().clear()
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('el botón muestra iniciales, nombre y cargo', async () => {
    montar()
    await conPerfil()

    expect(boton()).toHaveAccessibleName('Ana Núñez, Jefatura de bodega, menú de usuario')
    expect(boton()).toHaveTextContent('ANAna NúñezJefatura de bodega')
    expect(boton()).toHaveAttribute('aria-haspopup', 'menu')
    expect(boton()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost:8080/auth/me')
  })

  it('compacto, el botón muestra solo las iniciales y conserva su nombre accesible', async () => {
    montar('/flota', true)
    await conPerfil()

    expect(boton()).toHaveAccessibleName('Ana Núñez, Jefatura de bodega, menú de usuario')
    expect(boton()).toHaveTextContent(/^AN$/)
    fireEvent.click(boton())
    expect(screen.getByText('Ana Núñez')).toBeInTheDocument()
    expect(screen.getByText('Jefatura de bodega')).toBeInTheDocument()
  })

  it('el clic abre con la cabecera y las acciones, y otro clic cierra', async () => {
    montar()
    await conPerfil()

    fireEvent.click(boton())

    expect(boton()).toHaveAttribute('aria-expanded', 'true')
    expect(boton()).toHaveAttribute('aria-controls', screen.getByRole('menu').id)
    expect(screen.getByRole('menu')).toHaveAccessibleDescription(
      /Ana Núñez.*ana@atlas\.demo.*Jefatura de bodega/,
    )
    expect(nombres()).toEqual(['Mi perfil', 'Configuración', 'Cambiar contraseña', 'Cerrar sesión'])
    expect(screen.getByRole('separator')).toBeInTheDocument()
    expect(item('Mi perfil')).toHaveFocus()

    fireEvent.click(boton())
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it.each([
    ['ArrowDown', 'Mi perfil'],
    ['ArrowUp', 'Cerrar sesión'],
  ])('la tecla %s en el botón abre con el foco en «%s»', async (key, esperado) => {
    montar()
    await conPerfil()

    fireEvent.keyDown(boton(), { key })

    expect(item(esperado)).toHaveFocus()
  })

  it('las flechas, Inicio y Fin mueven el foco y dan la vuelta', async () => {
    montar()
    await conPerfil()
    fireEvent.click(boton())

    tecla('ArrowDown')
    expect(item('Configuración')).toHaveFocus()
    tecla('ArrowDown')
    tecla('ArrowDown')
    tecla('ArrowDown')
    expect(item('Mi perfil')).toHaveFocus()
    tecla('ArrowUp')
    expect(item('Cerrar sesión')).toHaveFocus()
    tecla('Home')
    expect(item('Mi perfil')).toHaveFocus()
    tecla('End')
    expect(item('Cerrar sesión')).toHaveFocus()
    tecla('a')
    expect(item('Cerrar sesión')).toHaveFocus()
  })

  it('con el menú abierto, las flechas en el botón vuelven a entrar', async () => {
    montar()
    await conPerfil()
    fireEvent.click(boton())
    boton().focus()

    fireEvent.keyDown(boton(), { key: 'ArrowUp' })
    expect(item('Cerrar sesión')).toHaveFocus()
    fireEvent.keyDown(boton(), { key: 'ArrowDown' })
    expect(item('Mi perfil')).toHaveFocus()
  })

  it.each(['Escape', 'Tab'])('%s con el foco en el botón también cierra', async (key) => {
    montar()
    await conPerfil()
    fireEvent.click(boton())
    boton().focus()

    tecla(key)

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it.each(['Escape', 'Tab'])('%s cierra y deja el foco en el botón', async (key) => {
    montar()
    await conPerfil()
    fireEvent.click(boton())

    tecla(key)

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(boton()).toHaveFocus()
  })

  it('un clic fuera cierra; uno dentro no', async () => {
    montar()
    await conPerfil()
    fireEvent.click(boton())

    fireEvent.pointerDown(screen.getByRole('menu'))
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.pointerDown(screen.getByText('Fuera del menú'))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('la barra espaciadora activa un enlace y el menú se cierra al navegar', async () => {
    const router = montar()
    await conPerfil()
    fireEvent.click(boton())
    tecla('End')
    tecla('ArrowUp')

    tecla(' ')

    await waitFor(() => expect(router.state.location.pathname).toBe('/cambiar-clave'))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('si se navega por fuera del menú, queda cerrado', async () => {
    const router = montar()
    await conPerfil()
    fireEvent.click(boton())

    await router.navigate('/alertas')

    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
  })

  it('sin permisos de gestión no ofrece Configuración', async () => {
    iniciarSesion('VER_OPERACION')
    montar()
    await conPerfil()

    fireEvent.click(boton())

    expect(nombres()).toEqual(['Mi perfil', 'Cambiar contraseña', 'Cerrar sesión'])
  })

  it('dentro de Configuración ofrece la Torre de control en su lugar', async () => {
    const router = montar('/configuracion/vehiculos')
    await conPerfil()
    fireEvent.click(boton())

    expect(nombres()).toEqual([
      'Mi perfil',
      'Torre de control',
      'Cambiar contraseña',
      'Cerrar sesión',
    ])
    fireEvent.click(item('Torre de control'))

    await waitFor(() => expect(router.state.location.pathname).toBe('/flota'))
  })

  it('mientras carga no inventa datos y ya deja cerrar sesión', async () => {
    perfil = () => new Promise<Response>(() => {})
    montar()

    expect(boton()).toHaveAccessibleName('Mi cuenta, menú de usuario')
    expect(boton()).not.toHaveTextContent('JEFE_BODEGA')
    fireEvent.click(boton())
    expect(screen.getByText('Cargando tus datos…')).toBeInTheDocument()
    fireEvent.click(item('Cerrar sesión'))

    expect(await screen.findByRole('heading', { name: 'Ingreso' })).toBeInTheDocument()
    expect(useSessionStore.getState().status).toBe('anonymous')
  })

  it('si /auth/me falla lo dice y el menú sigue sirviendo', async () => {
    perfil = () => Promise.resolve(respuestaJson({ detail: 'caído' }, 500))
    montar()
    fireEvent.click(boton())

    expect(await screen.findByText('No se pudieron cargar tus datos.')).toBeInTheDocument()
    expect(nombres()).toEqual(['Mi perfil', 'Configuración', 'Cambiar contraseña', 'Cerrar sesión'])
    expect(boton()).toHaveAccessibleName('Mi cuenta, menú de usuario')
  })

  it('no muestra un perfil que no es del usuario de la sesión', async () => {
    perfil = () => Promise.resolve(respuestaJson({ ...PERFIL, id: 'otro' }))
    montar()
    fireEvent.click(boton())

    expect(await screen.findByText('No se pudieron cargar tus datos.')).toBeInTheDocument()
    expect(screen.queryByText('Ana Núñez')).not.toBeInTheDocument()
  })

  it('cerrar sesión avisa al backend y vuelve al login, aunque el backend falle', async () => {
    fetchMock.mockImplementation((entrada) =>
      String(entrada).endsWith('/auth/me')
        ? perfil()
        : Promise.reject(new TypeError('Failed to fetch')),
    )
    montar()
    await conPerfil()
    fireEvent.click(boton())

    fireEvent.click(within(screen.getByRole('menu')).getByText('Cerrar sesión'))

    expect(await screen.findByRole('heading', { name: 'Ingreso' })).toBeInTheDocument()
    expect(fetchMock.mock.calls.map((c) => String(c[0]))).toContain(
      'http://localhost:8080/auth/logout',
    )
    expect(useSessionStore.getState().accessToken).toBeNull()
  })

  describe('Mi perfil', () => {
    async function abrirPerfil() {
      fireEvent.click(boton())
      fireEvent.click(item('Mi perfil'))
      return within(screen.getByRole('dialog', { name: 'Mi perfil' }))
    }

    it('muestra los datos y lo que la sesión puede hacer, sin nada que guardar', async () => {
      montar()
      await conPerfil()

      const ventana = await abrirPerfil()

      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
      expect(screen.getByRole('dialog')).toHaveFocus()
      expect(screen.getByRole('dialog').tagName).toBe('DIV')
      expect(ventana.getByText('Ana Núñez')).toBeInTheDocument()
      expect(ventana.getByText('AN')).toBeInTheDocument()
      expect(ventana.getByText('ana@atlas.demo')).toBeInTheDocument()
      expect(ventana.getAllByText('Jefatura de bodega')).toHaveLength(2)
      expect(ventana.getByText('Coordina la bodega central')).toBeInTheDocument()
      expect(ventana.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
        'Ver mapa, flota y alertas',
        'Gestionar vehículos y conductores',
      ])
      expect(ventana.getByText('Estos datos los cambia un administrador.')).toBeInTheDocument()
      expect(ventana.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument()
      expect(ventana.queryByRole('textbox')).not.toBeInTheDocument()
    })

    it('dice «Sin registrar» en los datos que no tiene', async () => {
      montar()
      await conPerfil()

      const ventana = await abrirPerfil()

      expect(ventana.getAllByText('Sin registrar')).toHaveLength(4)
    })

    it('muestra teléfono, cargo, cédula y último acceso, y el cargo en el menú', async () => {
      perfil = () =>
        Promise.resolve(
          respuestaJson({
            ...PERFIL,
            phone: '0991234567',
            jobTitle: 'Jefe de patio',
            document: '1710034065',
            lastLoginAt: '2026-12-27T15:00:00Z',
          }),
        )
      montar()
      await conPerfil()
      expect(boton()).toHaveAccessibleName('Ana Núñez, Jefe de patio, menú de usuario')

      const ventana = await abrirPerfil()

      expect(ventana.getByText('0991234567')).toBeInTheDocument()
      expect(ventana.getByText('1710034065')).toBeInTheDocument()
      expect(ventana.getAllByText('Jefe de patio')).toHaveLength(2)
      expect(ventana.getByText('Jefatura de bodega')).toBeInTheDocument()
      expect(ventana.queryByText('Sin registrar')).not.toBeInTheDocument()
      expect(ventana.queryByRole('textbox')).not.toBeInTheDocument()
    })

    it('vuelve a pedir los datos al abrirse', async () => {
      montar()
      await conPerfil()
      perfil = () => Promise.resolve(respuestaJson({ ...PERFIL, phone: '0987654321' }))

      const ventana = await abrirPerfil()

      expect(await ventana.findByText('0987654321')).toBeInTheDocument()
    })

    it('si no puede actualizarlos avisa que quizá no sean los últimos', async () => {
      montar()
      await conPerfil()
      perfil = () => Promise.resolve(respuestaJson({ detail: 'caído' }, 500))

      const ventana = await abrirPerfil()

      expect(await ventana.findByRole('alert')).toHaveTextContent('pueden no ser los últimos')
      expect(ventana.getByText('ana@atlas.demo')).toBeInTheDocument()
    })

    it.each(['Cerrar', 'Entendido'])(
      '«%s» la cierra y devuelve el foco al botón',
      async (nombre) => {
        montar()
        await conPerfil()
        const ventana = await abrirPerfil()

        fireEvent.click(ventana.getByRole('button', { name: nombre }))

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        expect(boton()).toHaveFocus()
      },
    )

    it('Escape la cierra y devuelve el foco al botón', async () => {
      montar()
      await conPerfil()
      await abrirPerfil()

      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(boton()).toHaveFocus()
    })

    it('mientras carga lo dice, sin datos de relleno', async () => {
      perfil = () => new Promise<Response>(() => {})
      montar()

      const ventana = await abrirPerfil()

      expect(ventana.getByRole('status')).toHaveTextContent('Cargando tus datos…')
      expect(ventana.queryByText('Correo')).not.toBeInTheDocument()
    })

    it('si falló la carga deja reintentar', async () => {
      perfil = () => Promise.resolve(respuestaJson({ detail: 'caído' }, 500))
      montar()
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      const ventana = await abrirPerfil()
      expect(await ventana.findByRole('alert')).toHaveTextContent('No se pudieron cargar')

      perfil = () => Promise.resolve(respuestaJson(PERFIL))
      fireEvent.click(ventana.getByRole('button', { name: 'Reintentar' }))

      expect(await ventana.findByText('ana@atlas.demo')).toBeInTheDocument()
    })

    it('una sesión sin permisos lo dice', async () => {
      iniciarSesion()
      montar()
      await conPerfil()

      const ventana = await abrirPerfil()

      expect(ventana.getByText('Tu sesión no tiene permisos asignados.')).toBeInTheDocument()
    })
  })
})
