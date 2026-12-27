import { describe, expect, it } from 'vitest'
import { haceCuanto, rechazoVigente, textoRechazo } from './textos'
import type { MotivoRechazo } from './gpsApi'

const AHORA = Date.parse('2026-12-26T15:00:00Z')
const antes = (s: number) => new Date(AHORA - s * 1000).toISOString()

describe('textos de señal', () => {
  it('expresa la antigüedad en palabras, sin tiempos negativos', () => {
    expect(haceCuanto(antes(-60), AHORA)).toBe('hace un momento')
    expect(haceCuanto(antes(10), AHORA)).toBe('hace 10 s')
    expect(haceCuanto(antes(125), AHORA)).toBe('hace 2 min')
    expect(haceCuanto(antes(3 * 3600), AHORA)).toBe('hace 3 h')
    expect(haceCuanto(antes(86_400), AHORA)).toBe('hace 1 día')
    expect(haceCuanto(antes(3 * 86_400), AHORA)).toBe('hace 3 días')
  })

  it('el rechazo solo está vigente si es posterior a la última señal', () => {
    const rechazo = { at: antes(10), reason: 'SIN_VEHICULO' as const }
    const senal = (s: number) => ({ receivedAt: antes(s), source: 'CELULAR' as const })
    expect(rechazoVigente({ lastSignal: null, lastRejection: null })).toBeNull()
    expect(rechazoVigente({ lastSignal: null, lastRejection: rechazo })).toBe(rechazo)
    expect(rechazoVigente({ lastSignal: senal(60), lastRejection: rechazo })).toBe(rechazo)
    expect(rechazoVigente({ lastSignal: senal(5), lastRejection: rechazo })).toBeNull()
  })

  it('un motivo desconocido no muestra su código', () => {
    const t = textoRechazo('ALGO_NUEVO' as MotivoRechazo)
    expect(Object.values(t).join(' ')).not.toContain('ALGO')
  })
})
