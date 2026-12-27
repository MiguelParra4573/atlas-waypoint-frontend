import { describe, expect, it } from 'vitest'
import { explicarAlerta } from './explicarAlerta'

describe('explicarAlerta sin motivo', () => {
  it.each([
    ['SPEEDING', 'Superó el límite de velocidad'],
    ['LONG_STOP', 'Estuvo detenido más tiempo del permitido'],
    ['NO_SIGNAL', 'Dejó de enviar su posición'],
    ['DELIVERY_DELAYED', 'La entrega va con retraso'],
    ['GEOFENCE_EXIT', 'Salió de la zona permitida'],
    ['ZONE_ENTRY', 'Entró a una zona vigilada'],
    ['OFF_HOURS', 'Se movió fuera del horario permitido'],
    ['PICO_Y_PLACA', 'Circuló en horario de pico y placa'],
  ])('%s', (type, frase) => {
    expect(explicarAlerta({ type })).toBe(frase)
    expect(
      explicarAlerta({ type, measuredValue: null, thresholdValue: null, zoneName: null }),
    ).toBe(frase)
  })

  it('un tipo desconocido no muestra el código', () => {
    expect(explicarAlerta({ type: 'ALGO_NUEVO' })).toBe('Algo nuevo')
  })
})

describe('explicarAlerta con motivo', () => {
  const zona = 'Quito Norte'

  it.each([
    [
      { type: 'SPEEDING', measuredValue: 78.4, thresholdValue: 50, zoneName: zona },
      '78 km/h en zona de 50 · Quito Norte',
    ],
    [{ type: 'SPEEDING', measuredValue: 95, thresholdValue: 90 }, '95 km/h con límite de 90'],
    [{ type: 'SPEEDING', measuredValue: 95, zoneName: zona }, '95 km/h · Quito Norte'],
    [
      { type: 'LONG_STOP', measuredValue: 25, thresholdValue: 15 },
      'Detenido 25 min (límite 15 min)',
    ],
    [
      { type: 'NO_SIGNAL', measuredValue: 80, thresholdValue: 5 },
      '1 h 20 min sin enviar señal (límite 5 min)',
    ],
    [{ type: 'NO_SIGNAL', measuredValue: 120 }, '2 h sin enviar señal'],
    [{ type: 'DELIVERY_DELAYED', measuredValue: 40 }, 'Entrega con 40 min de retraso'],
    [{ type: 'GEOFENCE_EXIT', zoneName: zona }, 'Salió de la zona Quito Norte'],
    [{ type: 'ZONE_ENTRY', zoneName: 'Puerto' }, 'Entró a la zona Puerto'],
    [{ type: 'OFF_HOURS', zoneName: zona }, 'Se movió fuera del horario permitido · Quito Norte'],
    [{ type: 'PICO_Y_PLACA', zoneName: zona }, 'Circuló en horario de pico y placa · Quito Norte'],
  ])('%o', (alerta, frase) => {
    expect(explicarAlerta(alerta)).toBe(frase)
  })
})

describe('explicarAlerta con el paso del tiempo', () => {
  const triggeredAt = '2026-12-21T10:00:00Z'
  const ahora = Date.parse('2026-12-21T11:30:00Z')

  it.each([
    ['LONG_STOP', 'Detenido 1 h 45 min'],
    ['NO_SIGNAL', '1 h 45 min sin enviar señal'],
    ['DELIVERY_DELAYED', 'Entrega con 1 h 45 min de retraso'],
  ])('%s abierta suma lo que lleva desde que se abrió', (type, frase) => {
    expect(explicarAlerta({ type, measuredValue: 15, triggeredAt }, ahora)).toBe(frase)
  })

  it('resuelta dice el total hasta que se resolvió', () => {
    const alerta = {
      type: 'LONG_STOP',
      measuredValue: 15,
      triggeredAt,
      resolvedAt: '2026-12-21T10:25:00Z',
    }
    expect(explicarAlerta(alerta, ahora)).toBe('Detenido 40 min')
  })

  it('el exceso de velocidad no cambia', () => {
    expect(explicarAlerta({ type: 'SPEEDING', measuredValue: 80, triggeredAt }, ahora)).toBe(
      '80 km/h',
    )
  })

  it('sin fecha válida o con el reloj atrasado queda lo medido', () => {
    const alerta = { type: 'NO_SIGNAL', measuredValue: 15 }
    expect(explicarAlerta({ ...alerta, triggeredAt: '' }, ahora)).toBe('15 min sin enviar señal')
    expect(explicarAlerta({ ...alerta, triggeredAt }, Date.parse(triggeredAt) - 60_000)).toBe(
      '15 min sin enviar señal',
    )
  })
})
