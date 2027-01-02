import { expect, it } from 'vitest'
import { elegirLugar, filaNueva, paquetesQueUbica, type Fila } from './revision'

const fila = (numero: number, cambios: Partial<Fila> = {}): Fila => ({
  ...filaNueva({
    numero,
    valores: {
      date: '4/1/2027',
      plate: 'PBA-1234',
      code: `PQ-${numero}`,
      recipient: 'Ana',
      address: 'Av Uno',
      cargoKg: '10',
      windowStart: '',
      windowEnd: '',
    },
  }),
  ...cambios,
})
const VIEJO = { lat: -0.1, lon: -78.4, text: 'Av Uno' }
const NUEVO = { lat: -0.2, lon: -78.5, text: 'Av Uno' }

it('corregir un lugar elegido mueve las filas iguales, no las que ubicó el servidor', () => {
  const filas = [
    fila(1, { lugar: VIEJO, elegido: true }),
    fila(2, { lugar: VIEJO, elegido: true }),
    fila(3),
    fila(4, { lugar: VIEJO }),
  ]

  expect(paquetesQueUbica(filas, 1)).toBe(3)
  expect(elegirLugar(filas, 1, NUEVO).map((f) => f.lugar)).toEqual([NUEVO, NUEVO, NUEVO, VIEJO])
})
