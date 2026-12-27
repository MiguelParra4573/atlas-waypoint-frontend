import { describe, expect, it } from 'vitest'
import { mensajeSeguro } from './mensajeSeguro'
import { ApiError } from './problem'

describe('mensajeSeguro', () => {
  it('deja pasar un texto que se puede leer', () => {
    const texto = 'El vehículo PBA-1234 ya tiene otro GPS activo.'
    expect(mensajeSeguro(texto, 409)).toBe(texto)
  })

  it.each([
    'El vehículo fec542de-77ea-464f-824d-4d6ecc53b442 ya tiene otro GPS',
    'java.lang.IllegalStateException: boom',
    'duplicate key value violates unique constraint "uk_vehicle_plate"',
    'Transición inválida de DECOMMISSIONED a IDLE',
    'Failed to read HTTP message',
  ])('reemplaza «%s»', (texto) => {
    expect(mensajeSeguro(texto, 409)).toMatch(/^No se pudo guardar/)
  })

  it('sin detail no muestra el título en inglés ni el código', () => {
    expect(new ApiError(500, { title: 'Internal Server Error' }).message).toMatch(
      /^Algo falló de nuestro lado/,
    )
    expect(new ApiError(404, null).message).toMatch(/^No encontramos/)
  })

  it('limpia también los mensajes por campo', () => {
    const error = new ApiError(422, {
      errors: [{ field: 'plate', message: 'Failed to convert value' }],
    })
    expect(error.problem?.errors).toEqual([{ field: 'plate', message: 'Revisa este valor' }])
  })
})
