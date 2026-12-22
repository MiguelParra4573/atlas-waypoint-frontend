import { describe, expect, it } from 'vitest'
import { fechaHora, hora } from './tiempo'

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
})
