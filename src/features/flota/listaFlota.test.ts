import { describe, expect, it } from 'vitest'
import { filtrarVehiculos } from './listaFlota'
import type { VehiculoEnVivo } from './types'

const v = (plate: string, status: VehiculoEnVivo['status']): VehiculoEnVivo => ({
  id: plate,
  plate,
  status,
  lat: 0,
  lon: 0,
  speedKmh: null,
  ts: '',
})
const todos = [v('ZZZ999', 'IDLE'), v('ABC123', 'ACTIVE'), v('ABD777', 'ACTIVE')]

describe('filtrarVehiculos', () => {
  it('sin filtros devuelve todos ordenados por placa', () => {
    expect(filtrarVehiculos(todos, '', 'TODOS').map((x) => x.plate)).toEqual([
      'ABC123',
      'ABD777',
      'ZZZ999',
    ])
  })
  it('busca por placa sin distinguir mayúsculas', () => {
    expect(filtrarVehiculos(todos, ' abc', 'TODOS').map((x) => x.plate)).toEqual(['ABC123'])
  })
  it('filtra por estado y combina con la búsqueda', () => {
    expect(filtrarVehiculos(todos, '', 'IDLE')).toHaveLength(1)
    expect(filtrarVehiculos(todos, 'zzz', 'ACTIVE')).toHaveLength(0)
  })
})
