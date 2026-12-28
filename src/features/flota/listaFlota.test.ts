import { describe, expect, it } from 'vitest'
import {
  contarPorEstado,
  estiloMarcador,
  filtrarVehiculos,
  haceCuanto,
  SIN_SENAL_MS,
  tieneSenal,
} from './listaFlota'
import type { VehiculoEnVivo } from './types'

const v = (plate: string, status: VehiculoEnVivo['status']): VehiculoEnVivo => ({
  id: plate,
  plate,
  status,
  lat: 0,
  lon: 0,
  speedKmh: null,
  headingDeg: null,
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
  it('busca por placa sin mirar guiones ni espacios', () => {
    const conGuion = [v('PBA-1234', 'ACTIVE')]
    for (const escrito of ['pba1234', 'PBA 1234', 'a-12']) {
      expect(filtrarVehiculos(conGuion, escrito, 'TODOS')).toHaveLength(1)
    }
    expect(filtrarVehiculos(todos, 'abc-123', 'TODOS')).toHaveLength(1)
  })
  it('los de baja solo salen con su filtro', () => {
    const conBaja = [...todos, v('BAJ001', 'DECOMMISSIONED')]
    expect(filtrarVehiculos(conBaja, '', 'TODOS')).toHaveLength(3)
    expect(filtrarVehiculos(conBaja, 'baj', 'TODOS')).toHaveLength(0)
    expect(filtrarVehiculos(conBaja, '', 'DECOMMISSIONED').map((x) => x.plate)).toEqual(['BAJ001'])
    expect(contarPorEstado(conBaja)).toMatchObject({ TODOS: 3, DECOMMISSIONED: 1 })
  })
  it('filtra por estado y combina con la búsqueda', () => {
    expect(filtrarVehiculos(todos, '', 'IDLE')).toHaveLength(1)
    expect(filtrarVehiculos(todos, 'zzz', 'ACTIVE')).toHaveLength(0)
  })
})

describe('señal y conteos', () => {
  const ahora = Date.parse('2026-12-21T10:00:00Z')

  it('tiene señal si la última posición es reciente', () => {
    expect(tieneSenal({ ts: '2026-12-21T09:59:50Z' }, ahora)).toBe(true)
    expect(tieneSenal({ ts: new Date(ahora - SIN_SENAL_MS - 1).toISOString() }, ahora)).toBe(false)
    expect(tieneSenal({ ts: 'no es fecha' }, ahora)).toBe(false)
  })

  it('describe la antigüedad de la posición', () => {
    expect(haceCuanto('2026-12-21T09:59:58Z', ahora)).toBe('hace 2 s')
    expect(haceCuanto('2026-12-21T09:57:00Z', ahora)).toBe('hace 3 min')
    expect(haceCuanto('2026-12-21T08:00:00Z', ahora)).toBe('hace 2 h')
    expect(haceCuanto('2026-12-20T09:00:00Z', ahora)).toBe('hace 1 día')
    expect(haceCuanto('2026-12-18T10:00:00Z', ahora)).toBe('hace 3 días')
    expect(haceCuanto('', ahora)).toBe('sin posición')
    expect(haceCuanto('', ahora, 'sin fecha')).toBe('sin fecha')
  })

  it('cuenta los vehículos por estado', () => {
    expect(contarPorEstado(todos)).toEqual({
      TODOS: 3,
      ACTIVE: 2,
      IDLE: 1,
      MAINTENANCE: 0,
      DECOMMISSIONED: 0,
    })
  })

  it('el marcador sin señal va punteado y el resto con el color de su estado', () => {
    expect(estiloMarcador('ACTIVE', false).dashArray).toBe('2 3')
    expect(estiloMarcador('ACTIVE', true).fillColor).toBe('#4C7BAA')
    expect(estiloMarcador('IDLE', true).color).toBe('#3F8A6C')
  })
})
