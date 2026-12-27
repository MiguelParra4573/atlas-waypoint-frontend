import { describe, expect, it } from 'vitest'
import { normalizarCelular, validarCelular } from './celular'
import { filtrarCelular } from './entrada'

describe('celular', () => {
  it.each(['0991234567', '099 123 4567', '099-123-4567', '+593991234567', '+593 99 123 4567'])(
    'admite «%s» y lo guarda como 09XXXXXXXX',
    (valor) => {
      expect(validarCelular(valor)).toBeNull()
      expect(normalizarCelular(valor)).toBe('0991234567')
    },
  )

  it.each(['099123456', '09912345678', '0891234567', '593991234567', '+5930991234567', '+59'])(
    'rechaza «%s»',
    (valor) => {
      expect(validarCelular(valor)).toMatch(/Celular inválido/)
    },
  )

  it('el filtro deja dígitos, espacios, guiones y un + al inicio', () => {
    expect(filtrarCelular('099a123.45+67', '')).toBe('0991234567')
    expect(filtrarCelular('+593 99-123-4567', '')).toBe('+593 99-123-4567')
  })
})
