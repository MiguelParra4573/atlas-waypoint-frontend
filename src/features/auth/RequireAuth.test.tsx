import { act, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { RequireAuth } from './RequireAuth'
import { useSessionStore } from './sessionStore'
import { jwtDePrueba } from './testing'

const entrar = (sub: string) =>
  useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION'], 'ADMIN', sub))

function montar() {
  const router = createMemoryRouter([
    {
      element: <RequireAuth />,
      children: [{ path: '/', element: <input aria-label="Borrador" /> }],
    },
  ])
  render(<RouterProvider router={router} />)
  fireEvent.change(screen.getByLabelText('Borrador'), { target: { value: 'nota de Ana' } })
}

describe('RequireAuth', () => {
  beforeEach(() => entrar('7'))

  it('si la sesión pasa a ser de otra persona, la página se monta de cero', () => {
    montar()

    act(() => entrar('8'))

    expect(screen.getByLabelText('Borrador')).toHaveValue('')
  })

  it('renovar el token de la misma persona conserva lo escrito', () => {
    montar()

    act(() => entrar('7'))

    expect(screen.getByLabelText('Borrador')).toHaveValue('nota de Ana')
  })
})
