import { describe, expect, it } from 'vitest'
import { usuarioDelToken } from './jwt'
import { jwtDePrueba } from './testing'

describe('usuarioDelToken', () => {
  it('lee id, rol y permisos del payload', () => {
    expect(usuarioDelToken(jwtDePrueba(['VER_OPERACION', 'RECONOCER_ALERTAS']))).toEqual({
      id: '7',
      role: 'DESPACHADOR',
      permissions: ['VER_OPERACION', 'RECONOCER_ALERTAS'],
    })
  })

  it('descarta permisos que no conoce', () => {
    expect(usuarioDelToken(jwtDePrueba(['VER_OPERACION', 'INVENTADO']))?.permissions).toEqual([
      'VER_OPERACION',
    ])
  })

  it('devuelve null con un token mal formado', () => {
    expect(usuarioDelToken('basura')).toBeNull()
    expect(usuarioDelToken('a.%%%.c')).toBeNull()
  })

  it('devuelve null si faltan claims', () => {
    const sinPermisos = `x.${btoa(JSON.stringify({ sub: '1', role: 'X' }))}.y`
    expect(usuarioDelToken(sinPermisos)).toBeNull()
  })
})
