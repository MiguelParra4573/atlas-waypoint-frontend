import type { AvisoPicoYPlaca } from './picoYPlacaApi'

/** Un día con restricción; `cambios` lo convierte en cualquier otro caso. */
export function avisoDe(date: string, cambios: Partial<AvisoPicoYPlaca> = {}): AvisoPicoYPlaca {
  return {
    date,
    enabled: true,
    applies: true,
    reason: null,
    holidayName: null,
    digits: [3, 4],
    timeRanges: [
      { start: '06:00', end: '09:30' },
      { start: '16:00', end: '20:00' },
    ],
    vehicles: [],
    ...cambios,
  }
}

export const sinRestriccion = (
  date: string,
  reason: NonNullable<AvisoPicoYPlaca['reason']>,
  holidayName: string | null = null,
) =>
  avisoDe(date, {
    enabled: reason !== 'DISABLED',
    applies: false,
    reason,
    holidayName,
    digits: [],
    timeRanges: [],
  })
