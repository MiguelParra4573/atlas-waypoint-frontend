import { describe, expect, it } from 'vitest'
import { condicionDe, textoDuracion } from './resumen'
import type { ReglaAlerta } from './reglasApi'

const regla = (cambios: Partial<ReglaAlerta>) => cambios as ReglaAlerta

describe('resumen de una regla', () => {
  it('escribe las duraciones como se dicen', () => {
    expect([30, 90, 2400, 7200, 3660].map(textoDuracion)).toEqual([
      '30 s',
      '1 min 30 s',
      '40 min',
      '2 h',
      '1 h 1 min',
    ])
  })

  it('dice la condición en lenguaje claro', () => {
    expect(condicionDe(regla({ type: 'SPEEDING', limiteGlobalKmh: 80, lecturasDeExceso: 1 }))).toBe(
      'Más de 80 km/h en 1 lectura',
    )
    expect(condicionDe(regla({ type: 'LONG_STOP', paradaMinimaS: 2400 }))).toBe(
      'Detenido más de 40 min',
    )
    expect(condicionDe(regla({ type: 'NO_SIGNAL', sinSenalS: 120 }))).toBe(
      'Sin señal durante más de 2 min',
    )
    expect(condicionDe(regla({ type: 'GEOFENCE_EXIT' }))).toBe('Sale de su zona asignada')
    expect(condicionDe(regla({ type: 'DELIVERY_DELAYED' }))).toBe('Una entrega se retrasa')
  })
})
