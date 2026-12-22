import { act, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useFlotaStore } from '../features/flota/flotaStore'
import { jwtDePrueba } from '../features/auth/testing'
import { useSessionStore } from '../features/auth/sessionStore'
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
  render(<RouterProvider router={router} />)
}

describe('AppLayout', () => {
  beforeEach(() => {
    useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION'], 'SUPERVISOR'))
  })
  afterEach(() => {
    useSessionStore.getState().clear()
    useFlotaStore.getState().reiniciar()
  })

  it('muestra la navegación y el rol del usuario', () => {
    abrir('/alertas')

    expect(screen.getByRole('link', { name: 'Torre de control' })).toHaveAttribute('href', '/flota')
    expect(screen.getByRole('link', { name: 'Alertas' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText('SUPERVISOR')).toBeInTheDocument()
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
