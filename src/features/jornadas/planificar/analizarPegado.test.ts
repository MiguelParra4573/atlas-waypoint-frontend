import { describe, expect, it } from 'vitest'
import { aEnviar, analizarPegado, avisoDePeso } from './analizarPegado'

const fila = (...celdas: string[]) => celdas.join('\t')

describe('lo que se pega desde Excel', () => {
  it('sin encabezado toma las columnas en orden e interpreta fecha, placa y hora', () => {
    const { filas, error } = analizarPegado(
      fila('4/1/27', 'pba-1234', 'PQ-1', 'Ana', 'Av. Uno, 12', '1.234,5', '8:00 a. m.', '17:30:00'),
    )

    expect(error).toBeNull()
    expect(filas[0]?.valores).toMatchObject({
      date: '04/01/2027',
      plate: 'PBA-1234',
      windowStart: '08:00',
      windowEnd: '17:30',
    })
    expect(aEnviar(filas[0]!.valores, null)).toEqual({
      date: '2027-01-04',
      plate: 'PBA-1234',
      code: 'PQ-1',
      recipient: 'Ana',
      address: 'Av. Uno, 12',
      cargoKg: '1234.5',
      windowStart: '08:00',
      windowEnd: '17:30',
    })
  })

  it('con encabezado admite otro orden y columnas de más, y la franja puede faltar', () => {
    const { filas } = analizarPegado(
      [
        'Peso (kg);Dirección;Nota;Código;Placa;Fecha;Destinatario',
        '12,5;Calle Dos;x;PQ-2;PBB-0002;2027-01-05;Luis',
      ].join('\n'),
    )

    expect(filas[0]?.numero).toBe(2)
    expect(aEnviar(filas[0]!.valores, { lat: -0.2, lon: -78.5, text: 'Calle Dos' })).toEqual({
      date: '2027-01-05',
      plate: 'PBB-0002',
      code: 'PQ-2',
      recipient: 'Luis',
      address: 'Calle Dos',
      cargoKg: '12.5',
      lat: -0.2,
      lon: -78.5,
    })
  })

  it('lo que no se entiende viaja como está escrito', () => {
    const { filas } = analizarPegado(fila('01/25/2027', 'X', '', '', '', '1.234', 'tarde', '25:00'))

    expect(aEnviar(filas[0]!.valores, null)).toMatchObject({
      date: '01/25/2027',
      cargoKg: '1.234',
      windowStart: 'tarde',
      windowEnd: '25:00',
    })
    expect(avisoDePeso('1.234')).toMatch(/miles o decimales/)
    expect(avisoDePeso('1,234 kg')).toMatch(/miles o decimales/)
    expect(avisoDePeso('1234,5')).toBeNull()
    expect(avisoDePeso('doce')).toBeNull()
  })

  it('dice qué columnas faltan o sobran, y el tope de filas', () => {
    expect(analizarPegado('Fecha\tPlaca\n4/1/27\tPBA-1234').error).toBe(
      'En el encabezado faltan: Código, Destinatario, Dirección, Peso (kg)',
    )
    expect(analizarPegado(fila('4/1/27', '1', '2', '3', '4', '5', '', '', 'x')).error).toMatch(
      /más de 8 columnas/,
    )
    expect(analizarPegado(Array(501).fill('4/1/27\tx').join('\n')).error).toBe(
      'Hay 501 filas; el máximo es 500',
    )
  })
})
