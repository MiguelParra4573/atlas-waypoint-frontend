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
    useFlotaStore.getState().cargar([
      {
        vehicleId: ID,
        ts: 't0',
        lat: -0.18,
        lon: -78.47,
        speedKmh: 10,
        headingDeg: null,
        plate: 'ABC123',
        status: 'ACTIVE',
      },
    ])
  })

  it('toma placa y estado del snapshot y descarta lo que no está en el catálogo', () => {
    const base = { ts: 't', lat: 1, lon: 1, speedKmh: null, headingDeg: null }
    useFlotaStore.getState().cargar([
      { ...base, vehicleId: 'a', plate: 'ZZZ999', status: 'IDLE' },
      { ...base, vehicleId: 'sin-placa', plate: null, status: null },
      { ...base, vehicleId: 'estado-raro', plate: 'QQQ111', status: 'OTRO' },
    ])
    expect(Object.keys(useFlotaStore.getState().vehiculos)).toEqual(['a'])
    expect(useFlotaStore.getState().vehiculos['a']).toMatchObject({
      plate: 'ZZZ999',
      status: 'IDLE',
    })
  })

  it('un evento de posición mueve el vehículo', () => {
    useFlotaStore.getState().aplicarEvento(posicion(ID, { ts: 't1', lat: -0.17, lon: -78.48 }))
    expect(useFlotaStore.getState().vehiculos[ID]).toMatchObject({
      lat: -0.17,
      lon: -78.48,
      ts: 't1',
      speedKmh: null,
      plate: 'ABC123',
    })
  })

  it('conserva el rumbo del snapshot y el de cada posición, que es opcional', () => {
    const rumbo = () => useFlotaStore.getState().vehiculos[ID]?.headingDeg
    useFlotaStore.getState().cargar([
      {
        vehicleId: ID,
        ts: 't0',
        lat: 0,
        lon: 0,
        speedKmh: 1,
        headingDeg: 45,
        plate: 'ABC123',
        status: 'ACTIVE',
      },
    ])
    expect(rumbo()).toBe(45)

    useFlotaStore.getState().aplicarEvento(posicion(ID, { lat: 1, lon: 1, headingDeg: 180 }))
    expect(rumbo()).toBe(180)

    useFlotaStore.getState().aplicarEvento(posicion(ID, { lat: 2, lon: 2 }))
    expect(rumbo()).toBeNull()
  })

  it('el límite de velocidad es el de cada posición y no se arrastra', () => {
    const limite = () => {
      const v = useFlotaStore.getState().vehiculos[ID]
      return [v?.speedLimitKmh, v?.speedLimitZone]
    }
    expect(limite()).toEqual([null, null])

    const { aplicarEvento } = useFlotaStore.getState()
    aplicarEvento(posicion(ID, { lat: 1, lon: 1, speedLimitKmh: 30, speedLimitZone: 'Centro' }))
    expect(limite()).toEqual([30, 'Centro'])

    aplicarEvento(posicion(ID, { lat: 2, lon: 2, speedLimitKmh: 90 }))
    expect(limite()).toEqual([90, null])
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
