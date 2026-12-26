import { describe, expect, it } from 'vitest'
import { iniciales } from './iniciales'

describe('iniciales', () => {
  it.each([
    ['Ana Núñez', 'AN'],
    ['  juan   de la cruz ', 'JD'],
    ['Administrador', 'A'],
    ['ángel ñacato', 'ÁÑ'],
    ['Ángel Ortiz'.normalize('NFD'), 'ÁO'],
    ['Ana (Turno 2) Ruiz', 'AT'],
    ['- Beto', 'B'],
  ])('de «%s» saca «%s»', (nombre, esperado) => {
    expect(iniciales(nombre)).toBe(esperado)
  })

  it.each(['', '   ', '123 - 4'])('sin letras («%s») no inventa ninguna', (nombre) => {
    expect(iniciales(nombre)).toBe('')
  })
})
