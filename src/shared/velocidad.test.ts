import { describe, expect, it } from 'vitest'
import { kmhMostrados, nivelDeVelocidad } from './velocidad'

describe('nivelDeVelocidad', () => {
  it.each([
    [0, 'ok'],
    [45, 'ok'],
    [46, 'wa'],
    [50, 'wa'],
    [50.4, 'er'],
    [51, 'er'],
  ])('con límite 50, a %s km/h es %s', (velocidad, nivel) => {
    expect(nivelDeVelocidad(velocidad, 50)).toBe(nivel)
  })

  it('sin velocidad o sin límite no hay color', () => {
    expect(nivelDeVelocidad(null, 50)).toBeNull()
    expect(nivelDeVelocidad(80, null)).toBeNull()
    expect(nivelDeVelocidad(80, undefined)).toBeNull()
  })
})

describe('kmhMostrados', () => {
  it('redondea, y un exceso de décimas no se muestra como el límite', () => {
    expect(kmhMostrados(43.6, 50)).toBe(44)
    expect(kmhMostrados(50.4, 50)).toBe(51)
    expect(kmhMostrados(50.4, null)).toBe(50)
  })
})
