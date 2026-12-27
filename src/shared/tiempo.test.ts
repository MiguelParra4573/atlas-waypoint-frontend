import { describe, expect, it } from 'vitest'
import { fechaHora, hora, sumarDias } from './tiempo'

describe('tiempo', () => {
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
