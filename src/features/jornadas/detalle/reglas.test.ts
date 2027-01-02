import { expect, it } from 'vitest'
import { accionesDe, destinoDeArrastre, enOrden, letraDe, llegaTarde, moverA } from './reglas'
import { jornadaDePrueba } from './testing'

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

it('las letras siguen al orden pedido, y un orden de otras paradas se ignora', () => {
  const { stops } = jornadaDePrueba()
  expect(enOrden(stops, ['s3', 's1', 's2']).map((p) => p.letter + p.id)).toEqual([
    'As3',
    'Bs1',
    'Cs2',
  ])
  expect(enOrden(stops, ['s3', 's1', 'otra'])).toBe(stops)
  expect([letraDe(25), letraDe(26)]).toEqual(['Z', 'AA'])
})

it('mover y arrastrar no se salen de la lista', () => {
  expect(moverA(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b'])
  expect(moverA(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c'])
  expect(moverA(['a', 'b', 'c'], 'a', 9)).toEqual(['b', 'c', 'a'])
  expect([10, 60, 500].map((y) => destinoDeArrastre([50, 150], y))).toEqual([0, 1, 2])
})
