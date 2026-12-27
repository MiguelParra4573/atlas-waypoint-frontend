import { describe, expect, it } from 'vitest'
import type { Geocerca } from './geocercasApi'
import { ofertaPara } from './ofertaPara'

const ZONA: Geocerca = {
  id: 'g1',
  name: 'Escuela',
  polygon: [],
  speedLimitKmh: 30,
  active: true,
  fleetWide: false,
  createdAt: '2026-12-27T10:00:00Z',
  purpose: 'SLOW_ZONE',
  vehiclesInside: null,
}

describe('ofertaPara', () => {
  it('velocidad reducida: el límite lo aplica la regla de fábrica a quienes tengan la zona', () => {
    expect(ofertaPara(ZONA)?.mensaje).toContain(
      'aplica los 30 km/h de «Escuela» a los vehículos que la tengan asignada',
    )
    expect(ofertaPara({ ...ZONA, fleetWide: true })?.mensaje).toContain('a toda la flota')
    expect(ofertaPara(ZONA)?.destino).toMatch(/tipo=SPEEDING&origen=fabrica$/)
  })

  it('velocidad reducida sin límite propio lo dice', () => {
    expect(ofertaPara({ ...ZONA, speedLimitKmh: null })?.mensaje).toContain(
      'no tiene límite propio',
    )
  })

  it.each(['DEPOT', 'OTHER'] as const)('%s no tiene regla que ofrecer', (purpose) => {
    expect(ofertaPara({ ...ZONA, purpose })).toBeNull()
  })
})
