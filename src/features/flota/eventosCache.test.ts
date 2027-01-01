import { QueryClient } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AlertPage } from '../alertas/alertasApi'
import { CLAVE_ENTREGAS, type Entrega } from '../configuracion/entregas/entregasApi'
import type { VehicleAlert, VehicleDetail } from '../vehiculo/vehiculoApi'
import { aplicarEventoNombrado } from './eventosCache'

const V = 'v1'
const alerta = (extra: object = {}) => ({
  schemaVersion: 1,
  id: 'a1',
  vehicleId: V,
  plate: 'ABC123',
  deliveryId: null,
  type: 'LONG_STOP',
  severity: 'MEDIUM',
  status: 'ACTIVE',
  triggeredAt: '2026-12-21T10:00:00Z',
  lastSeenAt: null,
  acknowledgedBy: null,
  acknowledgedAt: null,
  resolvedAt: null,
  ...extra,
})
const entrega = (extra: object = {}) => ({
  schemaVersion: 1,
  id: 'd1',
  vehicleId: null,
  originLocationId: 'o',
  destinationLocationId: 'x',
  plannedStart: 's',
  plannedEnd: 'e',
  cargoKg: null,
  status: 'PENDING',
  actualArrivalAt: null,
  ...extra,
})

function cliente() {
  const c = new QueryClient()
  c.setQueryData<AlertPage>(['alertas', 0], { items: [], page: 0, size: 20, total: 0 })
  c.setQueryData<AlertPage>(['alertas', 1], { items: [], page: 1, size: 20, total: 20 })
  c.setQueryData<VehicleAlert[]>(['vehiculo', V, 'alertas'], [])
  return c
}
const pagina0 = (c: QueryClient) => c.getQueryData<AlertPage>(['alertas', 0])!

afterEach(() => vi.restoreAllMocks())

describe('evento alert', () => {
  it('crea: entra a la primera página y a las alertas del vehículo, una sola vez', () => {
    const c = cliente()
    aplicarEventoNombrado(c, 'alert', alerta())
    aplicarEventoNombrado(c, 'alert', alerta())
    expect(pagina0(c).items.map((a) => a.id)).toEqual(['a1'])
    expect(pagina0(c).total).toBe(1)
    expect(c.getQueryData<AlertPage>(['alertas', 1])!.items).toHaveLength(0)
    expect(c.getQueryData<VehicleAlert[]>(['vehiculo', V, 'alertas'])).toHaveLength(1)
  })

  it('acepta la carga envuelta en {schemaVersion, tipo, vehicleId, datos} del backend', () => {
    const c = cliente()
    aplicarEventoNombrado(c, 'alert', {
      schemaVersion: 1,
      tipo: 'alert',
      vehicleId: V,
      datos: alerta(),
    })
    expect(pagina0(c).items.map((a) => a.id)).toEqual(['a1'])
  })

  it('reconoce: actualiza el estado sin cambiar el total', () => {
    const c = cliente()
    aplicarEventoNombrado(c, 'alert', alerta())
    aplicarEventoNombrado(c, 'alert', alerta({ status: 'ACKNOWLEDGED', acknowledgedBy: 'ana' }))
    expect(pagina0(c).items[0]?.status).toBe('ACKNOWLEDGED')
    expect(pagina0(c).total).toBe(1)
  })

  it('resuelve: sale de las abiertas y baja el total', () => {
    const c = cliente()
    aplicarEventoNombrado(c, 'alert', alerta())
    aplicarEventoNombrado(c, 'alert', alerta({ status: 'RESOLVED', resolvedAt: 'x' }))
    expect(pagina0(c).items).toHaveLength(0)
    expect(pagina0(c).total).toBe(0)
    expect(c.getQueryData<VehicleAlert[]>(['vehiculo', V, 'alertas'])?.[0]?.status).toBe('RESOLVED')
  })

  it('una alerta resuelta que no estaba no se agrega', () => {
    const c = cliente()
    aplicarEventoNombrado(c, 'alert', alerta({ status: 'RESOLVED' }))
    expect(pagina0(c).items).toHaveLength(0)
  })

  it('schemaVersion desconocido: avisa y no toca nada', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const c = cliente()
    expect(aplicarEventoNombrado(c, 'alert', alerta({ schemaVersion: 2 }))).toBe(true)
    expect(aviso).toHaveBeenCalled()
    expect(pagina0(c).items).toHaveLength(0)
  })

  it('un evento de otro tipo no se reconoce', () => {
    expect(aplicarEventoNombrado(cliente(), 'position', {})).toBe(false)
  })
})

describe('alertas de reglas propias', () => {
  it('dos del mismo tipo en un vehículo conviven y conservan el nombre de la regla', () => {
    const c = cliente()
    const zona = (id: string, ruleName: string) =>
      alerta({ id, type: 'ZONE_ENTRY', ruleId: `r-${id}`, ruleName })
    aplicarEventoNombrado(c, 'alert', zona('z1', 'Puerto'))
    aplicarEventoNombrado(c, 'alert', zona('z2', 'Bodega'))
    expect(pagina0(c).total).toBe(2)
    const delVehiculo = () => c.getQueryData<VehicleAlert[]>(['vehiculo', V, 'alertas'])!
    expect(delVehiculo().map((a) => a.ruleName)).toEqual(['Bodega', 'Puerto'])

    aplicarEventoNombrado(c, 'alert', { ...zona('z1', 'Puerto'), status: 'RESOLVED' })
    expect(pagina0(c).items.map((a) => a.id)).toEqual(['z2'])
  })

  it('sin ruleId ni ruleName quedan vacíos', () => {
    const c = cliente()
    aplicarEventoNombrado(c, 'alert', alerta())
    const [una] = c.getQueryData<VehicleAlert[]>(['vehiculo', V, 'alertas'])!
    expect(una).toMatchObject({ ruleId: null, ruleName: null })
  })
})

describe('evento delivery', () => {
  it('mantiene la lista de pendientes y el detalle del vehículo', () => {
    const c = new QueryClient()
    c.setQueryData<Entrega[]>(CLAVE_ENTREGAS, [])
    c.setQueryData<Partial<VehicleDetail>>(['vehiculo', V, 'detalle'], { id: V, deliveryId: null })
    aplicarEventoNombrado(c, 'delivery', entrega())
    aplicarEventoNombrado(c, 'delivery', entrega())
    expect(c.getQueryData<Entrega[]>(CLAVE_ENTREGAS)).toHaveLength(1)

    aplicarEventoNombrado(c, 'delivery', entrega({ vehicleId: V, status: 'IN_TRANSIT' }))
    expect(c.getQueryData<Entrega[]>(CLAVE_ENTREGAS)).toHaveLength(0)
    expect(c.getQueryData<VehicleDetail>(['vehiculo', V, 'detalle'])).toMatchObject({
      deliveryId: 'd1',
      deliveryStatus: 'IN_TRANSIT',
    })

    aplicarEventoNombrado(c, 'delivery', entrega({ vehicleId: V, status: 'NOT_DELIVERED' }))
    expect(c.getQueryData<Entrega[]>(CLAVE_ENTREGAS)).toHaveLength(0)
    expect(c.getQueryData<VehicleDetail>(['vehiculo', V, 'detalle'])).toMatchObject({
      deliveryStatus: 'NOT_DELIVERED',
    })
  })
})
