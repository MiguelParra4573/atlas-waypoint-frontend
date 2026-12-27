import { expect, it } from 'vitest'
import { cuantoDuro } from './historial'
import type { VehicleAlert } from './vehiculoApi'

const duro = (resolvedAt: string | null) =>
  cuantoDuro({ triggeredAt: '2026-12-21T10:00:00Z', resolvedAt } as VehicleAlert)

it('dice cuánto duró una alerta', () => {
  expect(duro('2026-12-21T10:00:30Z')).toBe('menos de 1 min')
  expect(duro('2026-12-21T10:45:00Z')).toBe('45 min')
  expect(duro('2026-12-21T12:00:00Z')).toBe('2 h')
  expect(duro(null)).toBeNull()
})
