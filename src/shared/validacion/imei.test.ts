import { describe, expect, it } from 'vitest'
import { generarImei, validarImei } from './imei'

describe('generarImei', () => {
  it('genera 15 dígitos válidos por Luhn', () => {
    for (let i = 0; i < 200; i++) {
      const imei = generarImei()
      expect(imei).toMatch(/^\d{15}$/)
      expect(validarImei(imei)).toBeNull()
    }
  })

  it('es determinista con una fuente fija', () => {
    expect(generarImei(() => 0)).toBe('000000000000000')
    expect(validarImei(generarImei(() => 0.99))).toBeNull()
  })
})
