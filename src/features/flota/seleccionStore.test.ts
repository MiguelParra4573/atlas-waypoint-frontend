import { expect, it } from 'vitest'
import type { SessionUser } from '../auth/jwt'
import { useSessionStore } from '../auth/sessionStore'
import { useSeleccionStore } from './seleccionStore'

const usuario = (id: string): SessionUser => ({
  id,
  role: 'ADMIN',
  permissions: [],
})

function buscarComo(id: string) {
  useSessionStore.setState({ status: 'authenticated', accessToken: 't', user: usuario(id) })
  useSeleccionStore.setState({ busqueda: 'PBA-003', filtro: 'IDLE', visto: 'v1' })
}

const LIMPIO = { busqueda: '', filtro: 'TODOS', visto: null }

it('cerrar sesión borra la búsqueda de la torre', () => {
  buscarComo('u1')
  useSessionStore.getState().clear()
  expect(useSeleccionStore.getState()).toMatchObject(LIMPIO)
})

it('también si la sesión pasa a ser de otra persona, pero no al renovarse', () => {
  buscarComo('u1')
  useSessionStore.setState({ accessToken: 't2', user: usuario('u1') })
  expect(useSeleccionStore.getState().busqueda).toBe('PBA-003')
  useSessionStore.setState({ user: usuario('u2') })
  expect(useSeleccionStore.getState()).toMatchObject(LIMPIO)
})
