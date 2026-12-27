import { describe, expect, it } from 'vitest'
import type { VehiculoEnVivo } from '../flota/types'
import type { Alert } from './alertasApi'
import { resumirOperativas } from './operativas'

const vehiculo = (id: string, status: VehiculoEnVivo['status']): VehiculoEnVivo => ({
  id,
  plate: id.toUpperCase(),
  status,
  lat: 0,
  lon: 0,
  speedKmh: null,
  headingDeg: null,
  ts: '',
})

const alerta = (
  id: string,
  vehicleId: string,
  severity: string,
  triggeredAt: string,
  status = 'ACTIVE',
): Alert => ({
  id,
  vehicleId,
  deliveryId: null,
  type: 'SPEEDING',
  severity,
  status,
  triggeredAt,
  lastSeenAt: null,
  acknowledgedBy: null,
  acknowledgedAt: null,
  resolvedAt: null,
})

describe('resumirOperativas', () => {
  const vehiculos = {
    a: vehiculo('a', 'ACTIVE'),
    m: vehiculo('m', 'MAINTENANCE'),
    x: vehiculo('x', 'DECOMMISSIONED'),
  }
  const resumen = resumirOperativas(
    [
      alerta('media-nueva', 'a', 'MEDIUM', '2026-12-21T12:00:00Z'),
      alerta('alta-vieja', 'a', 'HIGH', '2026-12-21T08:00:00Z'),
      alerta('alta-nueva', 'm', 'HIGH', '2026-12-21T09:00:00Z'),
      alerta('reconocida', 'a', 'HIGH', '2026-12-21T11:00:00Z', 'ACKNOWLEDGED'),
      alerta('de-baja', 'x', 'HIGH', '2026-12-21T13:00:00Z'),
      alerta('desconocida', 'otro', 'HIGH', '2026-12-21T13:00:00Z'),
    ],
    vehiculos,
  )

  it('deja las sin reconocer de vehículos operativos, por gravedad y luego por hora', () => {
    expect(resumen.pendientes.map((p) => p.alerta.id)).toEqual([
      'alta-nueva',
      'alta-vieja',
      'media-nueva',
    ])
    expect(resumen.pendientes[0]?.placa).toBe('M')
  })

  it('cuenta aparte las abiertas y las de vehículos sin posición', () => {
    expect(resumen.abiertas).toBe(4)
    expect(resumen.sinPosicion).toBe(1)
  })
})
