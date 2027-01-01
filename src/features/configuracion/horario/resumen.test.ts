import { describe, expect, it } from 'vitest'
import { diasLibres, duracion, nombrarDias, resumirHorario } from './resumen'

const TIEMPOS = { loadMinutes: 60, closingMarginMinutes: 60, breakMinutes: null }
const dia = (dayOfWeek: number, start = '08:00', end = '18:00') => ({ dayOfWeek, start, end })

describe('resumen del horario', () => {
  it('agrupa los días con el mismo horario y calcula salida, regreso y reparto', () => {
    const dias = [6, 1, 2, 3, 4, 5].map((d) => (d === 6 ? dia(d, '09:00', '13:00') : dia(d)))

    expect(resumirHorario(dias, TIEMPOS)).toEqual([
      'Lunes a viernes: el equipo entra a las 08:00, sale a ruta a las 09:00 y regresa a más tardar a las 17:00 (8 h de reparto).',
      'Sábado: el equipo entra a las 09:00, sale a ruta a las 10:00 y regresa a más tardar a las 12:00 (2 h de reparto).',
    ])
    expect(diasLibres(dias)).toBe('No se trabaja: domingo.')
  })

  it('descuenta la pausa y dice «a la» en la una', () => {
    expect(
      resumirHorario([dia(1, '00:30', '09:00')], {
        loadMinutes: 30,
        closingMarginMinutes: 0,
        breakMinutes: 45,
      }),
    ).toEqual([
      'Lunes: el equipo entra a las 00:30, sale a ruta a la 01:00 y regresa a más tardar a las 09:00 (7 h 15 min de reparto).',
    ])
  })

  it('avisa cuando no queda tiempo de reparto', () => {
    expect(resumirHorario([dia(1, '08:00', '10:00')], TIEMPOS)).toEqual([
      'Lunes: de 08:00 a 10:00 no queda tiempo de reparto.',
    ])
  })

  it('nombra tramos, pares y días sueltos', () => {
    expect(nombrarDias([1, 2])).toBe('lunes y martes')
    expect(nombrarDias([5, 1, 3])).toBe('lunes, miércoles y viernes')
    expect(nombrarDias([1, 2, 3, 5])).toBe('lunes a miércoles y viernes')
    expect(diasLibres([1, 2, 3, 4, 5, 6, 7].map((d) => dia(d)))).toBeNull()
    expect(duracion(45)).toBe('45 min')
  })
})
