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
