import { beforeEach, describe, expect, it } from 'vitest'
import { renderHook } from '@testing-library/react'
import { tienePermiso, useSessionStore, useTieneAlgunPermiso } from './sessionStore'
import { jwtDePrueba } from './testing'

describe('sessionStore', () => {
  beforeEach(() => useSessionStore.getState().clear())

  it('un token válido deja la sesión autenticada con sus permisos', () => {
    useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION']))

    expect(useSessionStore.getState().status).toBe('authenticated')
    expect(tienePermiso('VER_OPERACION')).toBe(true)
    expect(tienePermiso('RECONOCER_ALERTAS')).toBe(false)
  })

  it('un token ilegible deja la sesión anónima', () => {
    useSessionStore.getState().setAccessToken('basura')

    expect(useSessionStore.getState()).toMatchObject({ status: 'anonymous', accessToken: null })
  })

  it('clear borra token y usuario, y tienePermiso pasa a false', () => {
    useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION']))
    useSessionStore.getState().clear()

    expect(useSessionStore.getState()).toMatchObject({ accessToken: null, user: null })
    expect(tienePermiso('VER_OPERACION')).toBe(false)
  })

  it('useTieneAlgunPermiso basta con uno de los permisos', () => {
    useSessionStore.getState().setAccessToken(jwtDePrueba(['GESTIONAR_FLOTA']))

    const con = renderHook(() => useTieneAlgunPermiso(['GESTIONAR_USUARIOS', 'GESTIONAR_FLOTA']))
    const sin = renderHook(() => useTieneAlgunPermiso(['GESTIONAR_USUARIOS']))

    expect(con.result.current).toBe(true)
    expect(sin.result.current).toBe(false)
  })

  it('useTieneAlgunPermiso sin sesión es false', () => {
    const { result } = renderHook(() => useTieneAlgunPermiso(['GESTIONAR_FLOTA']))

    expect(result.current).toBe(false)
  })
})
