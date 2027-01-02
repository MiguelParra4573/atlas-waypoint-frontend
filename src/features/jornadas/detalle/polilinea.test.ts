import { expect, it } from 'vitest'
import { decodificarPolilinea } from './polilinea'

it('decodifica el ejemplo de la documentación de Google', () => {
  expect(decodificarPolilinea('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
    [38.5, -120.2],
    [40.7, -120.95],
    [43.252, -126.453],
  ])
})

it('sin texto no hay puntos y un final cortado se descarta', () => {
  expect(decodificarPolilinea('')).toEqual([])
  expect(decodificarPolilinea('_p~iF~ps|U_ulL')).toEqual([[38.5, -120.2]])
})
