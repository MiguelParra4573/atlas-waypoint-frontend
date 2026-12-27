import { describe, expect, it } from 'vitest'
import { duracionEnMinutos, fechaHora, hora, instantesDeDias, sumarDias } from './tiempo'

describe('tiempo', () => {
  it.each([
    [45, '45 min'],
    [80, '1 h 20 min'],
    [1439, '23 h 59 min'],
    [1440, '1 día'],
    [6164, '4 días 6 h'],
  ])('%i minutos se leen como «%s»', (minutos, texto) => {
    expect(duracionEnMinutos(minutos)).toBe(texto)
  })

  it('muestra la hora de Quito sin importar la zona del navegador', () => {
    expect(hora('2026-12-22T21:19:37Z')).toBe('16:19:37')
  })

  it('sin fecha devuelve un guion', () => {
    expect(hora(null)).toBe('—')
    expect(fechaHora(null)).toBe('—')
  })

  it('la fecha corta también usa la zona de Quito', () => {
    expect(fechaHora('2026-12-23T02:00:00Z')).toContain('22/12/26')
  })

  it.each([
    ['2026-12-26', 1, '2026-12-27'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2027-01-01', -1, '2026-12-31'],
    ['2027-02-28', 1, '2027-03-01'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2028-02-29', 1, '2028-03-01'],
    ['2027-04-30', 1, '2027-05-01'],
  ])('sumar a %s %i día(s) da %s', (fecha, dias, esperada) => {
    expect(sumarDias(fecha, dias)).toBe(esperada)
  })
})

describe('instantesDeDias', () => {
  it('abarca los días completos de Quito, también el último', () => {
    expect(instantesDeDias('2026-12-30', '2026-12-31')).toEqual({
      desde: '2026-12-30T00:00:00-05:00',
      hasta: '2027-01-01T00:00:00-05:00',
    })
  })

  it('lo que no se pide queda vacío', () => {
    expect(instantesDeDias(null, null)).toEqual({ desde: null, hasta: null })
  })
})
