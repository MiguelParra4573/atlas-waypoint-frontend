import { expect, it } from 'vitest'
import { accionesDe, llegaTarde } from './reglas'

const NADA = {
  editar: false,
  confirmar: false,
  reabrir: false,
  cancelar: false,
  cambiarVehiculo: false,
}

it.each([
  ['DRAFT', { editar: true, confirmar: true, cancelar: true, cambiarVehiculo: true }],
  ['CONFIRMED', { reabrir: true, cancelar: true, cambiarVehiculo: true }],
  ['IN_PROGRESS', {}],
  ['CLOSED', {}],
  ['CANCELLED', {}],
] as const)('en %s ofrece lo que corresponde, y sin permiso nada', (estado, si) => {
  expect(accionesDe(estado, true)).toEqual({ ...NADA, ...si })
  expect(accionesDe(estado, false)).toEqual(NADA)
})

it('llega tarde solo después del fin de la franja', () => {
  const fin = '2027-01-04T12:00:00-05:00'
  expect(llegaTarde('2027-01-04T17:00:00Z', fin)).toBe(false)
  expect(llegaTarde('2027-01-04T17:01:00Z', fin)).toBe(true)
  expect(llegaTarde(null, fin)).toBe(false)
})
