import { QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '../features/auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../features/auth/testing'
import { MenuUsuario } from '../features/perfil/MenuUsuario'
import { PERFIL } from '../features/perfil/testing'
import { queryClient } from './queryClient'

const BETO = { ...PERFIL, id: '8', email: 'beto@atlas.demo', fullName: 'Beto Ruiz' }

const entrar = (sub: string) =>
  useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION'], 'ADMIN', sub))

/** Lo que guarda la caché, como texto: ahí no debe quedar nada de quien ya se fue. */
const enCache = () =>
  JSON.stringify(
    queryClient
      .getQueryCache()
      .getAll()
      .map((q) => q.state.data),
  )

function montar() {
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={createMemoryRouter([{ path: '*', element: <MenuUsuario /> }])} />
    </QueryClientProvider>,
  )
}

describe('caché de la app al cambiar la sesión', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    // El backend responde según el token con que se pregunte.
    fetchMock.mockImplementation((_, init) => {
      const token = new Headers(init?.headers).get('Authorization') ?? ''
      const carga = token.split('.')[1] ?? ''
      const sub = carga ? (JSON.parse(atob(carga)) as { sub: string }).sub : ''
      return Promise.resolve(respuestaJson(sub === '7' ? PERFIL : BETO))
    })
    entrar('7')
  })
  afterEach(() => {
    useSessionStore.getState().clear()
    queryClient.clear()
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('al cerrar sesión no queda el perfil', async () => {
    montar()
    await screen.findByText('Ana Núñez')

    act(() => useSessionStore.getState().clear())

    expect(
      queryClient
        .getQueryCache()
        .getAll()
        .filter((q) => q.state.data),
    ).toHaveLength(0)
    expect(screen.queryByText('Ana Núñez')).not.toBeInTheDocument()
  })

  it('el siguiente en entrar ve lo suyo y nunca lo del anterior', async () => {
    montar()
    await screen.findByText('Ana Núñez')

    act(() => useSessionStore.getState().clear())
    act(() => entrar('8'))

    expect(screen.queryByText('Ana Núñez')).not.toBeInTheDocument()
    expect(await screen.findByText('Beto Ruiz')).toBeInTheDocument()
    expect(enCache()).not.toContain('Ana Núñez')
  })

  it('si el token pasa a ser de otro sin cerrar sesión, se descarta lo cargado', async () => {
    queryClient.setQueryData(['ajeno'], { de: 'Ana Núñez' })
    montar()
    await screen.findByText('Ana Núñez')

    act(() => entrar('8'))

    expect(screen.queryByText('Ana Núñez')).not.toBeInTheDocument()
    expect(await screen.findByText('Beto Ruiz')).toBeInTheDocument()
    expect(enCache()).not.toContain('Ana Núñez')
  })

  it('renovar el token de la misma persona conserva la caché', async () => {
    montar()
    await screen.findByText('Ana Núñez')

    act(() => entrar('7'))

    expect(screen.getByText('Ana Núñez')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledOnce()
  })
})
