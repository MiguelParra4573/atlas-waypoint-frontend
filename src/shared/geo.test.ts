import { describe, expect, it } from 'vitest'
import { QUITO } from './geo'

describe('QUITO', () => {
  it('es el centro de la operación: Quito, Ecuador', () => {
    expect(QUITO).toEqual([-0.18, -78.47])
  })
})
