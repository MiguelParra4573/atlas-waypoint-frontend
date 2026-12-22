import { beforeEach, describe, expect, it } from 'vitest'
import { useFlotaStore } from './flotaStore'
import type { EventoDeFlota } from './types'

const ID = '11111111-1111-1111-1111-111111111111'

function posicion(vehicleId: string, datos: Record<string, unknown>, tipo = 'position') {
  return { schemaVersion: 1, tipo, vehicleId, datos } satisfies EventoDeFlota
}

describe('flotaStore', () => {
  beforeEach(() => {
    useFlotaStore.getState().reiniciar()
    useFlotaStore
      .getState()
      .cargar(
        [{ vehicleId: ID, ts: 't0', lat: 4.7, lon: -74, speedKmh: 10, headingDeg: null }],
        [{ id: ID, plate: 'ABC123', status: 'ACTIVE' }],
      )
  })

  it('cruza el snapshot con el catálogo y descarta lo que no está en el catálogo', () => {
    useFlotaStore
      .getState()
      .cargar([{ vehicleId: 'x', ts: 't', lat: 1, lon: 1, speedKmh: null, headingDeg: null }], [])
    expect(useFlotaStore.getState().vehiculos).toEqual({})
  })

  it('un evento de posición mueve el vehículo', () => {
    useFlotaStore.getState().aplicarEvento(posicion(ID, { ts: 't1', lat: 4.8, lon: -74.1 }))
    expect(useFlotaStore.getState().vehiculos[ID]).toMatchObject({
      lat: 4.8,
      lon: -74.1,
      ts: 't1',
      speedKmh: null,
      plate: 'ABC123',
    })
  })

  it('ignora tipos desconocidos, vehículos ajenos y datos inválidos', () => {
    const antes = useFlotaStore.getState().vehiculos
    const { aplicarEvento } = useFlotaStore.getState()
    aplicarEvento(posicion(ID, { lat: 9, lon: 9 }, 'delivery'))
    aplicarEvento(posicion('otro', { lat: 9, lon: 9 }))
    aplicarEvento(posicion(ID, { lat: 'x', lon: 9 }))
    expect(useFlotaStore.getState().vehiculos).toBe(antes)
  })

  it('guarda el estado de conexión', () => {
    useFlotaStore.getState().setConexion('reconectando')
    expect(useFlotaStore.getState().conexion).toBe('reconectando')
  })
})
