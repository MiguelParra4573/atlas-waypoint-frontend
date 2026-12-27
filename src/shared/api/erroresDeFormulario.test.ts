import { describe, expect, it } from 'vitest'
import { erroresDeFormulario } from './erroresDeFormulario'
import { ApiError } from './problem'

describe('erroresDeFormulario', () => {
  it('una regla de negocio con field va al campo', () => {
    const error = new ApiError(422, { detail: 'La placa ya existe', field: 'plate' })

    expect(erroresDeFormulario(error)).toEqual({
      campos: { plate: 'La placa ya existe' },
      general: null,
    })
  })

  it('la lista errors de la validación del cuerpo va campo por campo', () => {
    const error = new ApiError(422, {
      detail: 'Datos inválidos',
      errors: [
        { field: 'name', message: 'no debe estar vacío' },
        { field: 'name', message: 'segundo mensaje, se ignora' },
        { field: 'email', message: 'correo inválido' },
        { field: 7 },
        'basura',
      ],
    })

    expect(erroresDeFormulario(error)).toEqual({
      campos: { name: 'no debe estar vacío', email: 'correo inválido' },
      general: null,
    })
  })

  it('sin campo el mensaje queda como general', () => {
    expect(erroresDeFormulario(new ApiError(409, { detail: 'Conflicto' }))).toEqual({
      campos: {},
      general: 'Conflicto',
    })
  })

  it('una entrada de errors sin message usa un texto por defecto', () => {
    const error = new ApiError(422, { errors: [{ field: 'x' }] })

    expect(erroresDeFormulario(error).campos).toEqual({ x: 'Revisa este valor' })
  })

  it('un error que no es de la API sale como general', () => {
    expect(erroresDeFormulario(new Error('sin red'))).toEqual({ campos: {}, general: 'sin red' })
    expect(erroresDeFormulario('raro').general).toBe('No pudimos guardar. Inténtalo de nuevo.')
  })
})
