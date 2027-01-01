import { describe, expect, it } from 'vitest'
import { textoDeMeta } from './catalogo'
import { avanceDe, cumplimientoDe } from './cumplimiento'

describe('cumplimientoDe', () => {
  it.each([
    [90, 'ok'],
    [89.9, 'wa'],
    [81, 'wa'],
    [80.9, 'er'],
    [0, 'er'],
  ] as const)('con mínimo 90, %s es %s', (valor, estado) => {
    expect(cumplimientoDe('ENTREGAS_A_TIEMPO', valor, 90)).toBe(estado)
  })

  it.each([
    [9, 'ok'],
    [10, 'wa'],
    [11, 'er'],
  ] as const)('con máximo 10, %s es %s', (valor, estado) => {
    expect(cumplimientoDe('ALERTAS_SIN_RECONOCER', valor, 10)).toBe(estado)
  })

  it('con máximo 0, cero cumple y uno no', () => {
    expect(cumplimientoDe('ENTREGAS_ATRASADAS', 0, 0)).toBe('ok')
    expect(cumplimientoDe('ENTREGAS_ATRASADAS', 1, 0)).toBe('er')
  })

  it('lo que se acumula en el día no está incumplido por no haber llegado', () => {
    expect(cumplimientoDe('KM_RECORRIDOS', 5, 1000)).toBe('curso')
    expect(cumplimientoDe('KM_RECORRIDOS', 1000, 1000)).toBe('ok')
  })

  it('sin dato o sin meta no hay color', () => {
    expect(cumplimientoDe('UTILIZACION', null, 50)).toBeNull()
    expect(cumplimientoDe('UTILIZACION', 50, null)).toBeNull()
  })
})

it('la barra no pasa de llena ni divide por cero', () => {
  expect(avanceDe(50, 100)).toBe(0.5)
  expect(avanceDe(300, 100)).toBe(1)
  expect(avanceDe(0, 0)).toBe(0)
  expect(avanceDe(3, 0)).toBe(1)
})

it('la meta se lee en la unidad del usuario', () => {
  expect(textoDeMeta('ENTREGAS_A_TIEMPO', 95)).toBe('95 % o más')
  expect(textoDeMeta('TIEMPO_DETENIDO', 90)).toBe('máximo 1.5 h')
  expect(textoDeMeta('ALERTAS_SIN_RECONOCER', 10)).toBe('máximo 10')
})
