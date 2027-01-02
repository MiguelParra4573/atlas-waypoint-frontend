import { describe, expect, it } from 'vitest'
import {
  decodificar,
  detectarSeparador,
  esLibroExcel,
  leerDecimal,
  leerFecha,
  leerFilasCarga,
  leerHora,
  separarCsv,
} from './cargaTabular'

const sinCabecera = { maximoBytes: 200_000, maximoFilas: 366, esCabecera: () => false }

describe('separadores y comillas', () => {
  it('detecta el separador que sigue a la fecha, aunque el nombre tenga otro', () => {
    expect(detectarSeparador('2027-01-01;Fundación de Quito, feriado')).toBe(';')
    expect(detectarSeparador('\n;;\n2027-01-01\ta; b')).toBe('\t')
    expect(detectarSeparador('2027-01-01')).toBe(';')
  })

  it('respeta comillas, comillas dobles, separadores y saltos dentro de la celda', () => {
    expect(separarCsv('a;"b;""c""\r\nd";e\r\nf;g\rh\n', ';')).toEqual({
      filas: [['a', 'b;"c"\r\nd', 'e'], ['f', 'g'], ['h']],
      comillaSinCerrar: null,
    })
  })
})

describe('codificación', () => {
  it('lee UTF-8 y quita el BOM', () => {
    const bytes = new TextEncoder().encode('\uFEFFAño;Fundación')
    expect(decodificar(bytes)).toBe('Año;Fundación')
  })

  it('si no es UTF-8 válido, lee windows-1252', () => {
    // «Año;Día» como lo guarda Excel en Windows.
    const bytes = new Uint8Array([0x41, 0xf1, 0x6f, 0x3b, 0x44, 0xed, 0x61])
    expect(decodificar(bytes)).toBe('Año;Día')
  })

  it('reconoce un libro de Excel por nombre o por contenido', () => {
    expect(esLibroExcel('feriados.XLSX', new Uint8Array())).toBe(true)
    expect(esLibroExcel('a.csv', new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toBe(true)
    expect(esLibroExcel('a.csv', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]))).toBe(true)
    expect(esLibroExcel('a.csv', new TextEncoder().encode('fecha'))).toBe(false)
  })
})

describe('fechas', () => {
  it.each(['2027-01-09', '09/01/2027', '9-1-2027', ' 9/01/2027 '])(
    '«%s» es el 9 de enero: el día va primero',
    (texto) => {
      expect(leerFecha(texto)).toEqual({ fecha: '2027-01-09', error: null })
    },
  )

  it('no interpreta mes/día', () => {
    expect(leerFecha('01/25/2027').error).toBe(
      'El mes 25 no existe: el día va primero (día/mes/año)',
    )
    expect(leerFecha('2027-13-01').error).toBe('El mes 13 no existe')
    expect(leerFecha('1/0/2027').error).toMatch(/El mes 0 no existe/)
  })

  it('el 29 de febrero solo existe en año bisiesto', () => {
    expect(leerFecha('29/02/2028').error).toBeNull()
    expect(leerFecha('29/02/2027').error).toBe('Ese día no existe en el calendario')
    expect(leerFecha('31-04-2027').error).toBe('Ese día no existe en el calendario')
  })

  it.each([
    ['', 'Falta la fecha'],
    ['mañana', /no reconocida/],
    ['1/1/27', /no reconocida/],
    ['1/1-2027', /no reconocida/],
  ])('rechaza «%s»', (texto, mensaje) => {
    expect(leerFecha(texto).error).toMatch(mensaje)
  })
})

describe('lo que abrevia Excel', () => {
  it('el año de dos cifras solo vale si se pide', () => {
    expect(leerFecha('4/1/27', { anioCorto: true })).toEqual({ fecha: '2027-01-04', error: null })
    expect(leerFecha('1/25/27', { anioCorto: true }).error).toMatch(/El mes 25 no existe/)
    expect(leerFecha('4/1/27').error).toMatch(/no reconocida/)
  })

  it.each([
    ['8:00', '08:00'],
    ['08:00:00', '08:00'],
    ['8:00 a. m.', '08:00'],
    ['12:30 a.m.', '00:30'],
    ['12:00\u00a0p.\u00a0m.', '12:00'],
    ['5:15:00 PM', '17:15'],
  ])('la hora «%s» es %s', (texto, hora) => {
    expect(leerHora(texto)).toBe(hora)
  })

  it.each(['', '8', '24:00', '13:00 p. m.', '8:60'])('«%s» no es una hora', (texto) => {
    expect(leerHora(texto)).toBeNull()
  })

  it.each([
    ['12', '12'],
    ['12,5', '12.5'],
    ['0,500', '0.500'],
    ['1234,567', '1234.567'],
    ['1.234,5', '1234.5'],
    ['1,234.50', '1234.50'],
    ['1.234.567', '1234567'],
    ['1 234', '1234'],
  ])('el número «%s» es %s', (texto, numero) => {
    expect(leerDecimal(texto)).toBe(numero)
  })

  it.each(['1.234', '1,234', '', 'doce', '-3', '1.23.4'])('«%s» no se adivina', (texto) => {
    expect(leerDecimal(texto)).toBeNull()
  })
})

describe('leerFilasCarga', () => {
  it('salta la cabecera y conserva el número de fila de la hoja', () => {
    const { filas } = leerFilasCarga('Cabecera\r\n;;\r\nx;y\r\n', {
      ...sinCabecera,
      esCabecera: (celdas) => celdas[0] === 'Cabecera',
    })
    expect(filas).toEqual([{ numero: 3, celdas: ['x', 'y'] }])
  })

  it('devuelve la cabecera que saltó', () => {
    const lectura = leerFilasCarga('b;a\n1;2', { ...sinCabecera, esCabecera: () => true })
    expect(lectura.cabecera).toEqual(['b', 'a'])
    expect(leerFilasCarga('1;2', sinCabecera)).not.toHaveProperty('cabecera')
  })

  it('el límite de bytes y el de filas usan los valores que se le pasan', () => {
    expect(leerFilasCarga('a;b', { ...sinCabecera, maximoBytes: 2 }).error).toBe(
      'El texto supera los 0.002 kB',
    )
    expect(leerFilasCarga('a\nb\nc', { ...sinCabecera, maximoFilas: 2 })).toEqual({
      filas: [],
      error: 'Hay 3 filas; el máximo es 2',
    })
  })

  it('una comilla sin cerrar o un texto sin datos detienen todo el envío', () => {
    expect(leerFilasCarga('a\n"b', sinCabecera).error).toBe(
      'Hay una comilla sin cerrar en la fila 2',
    )
    expect(leerFilasCarga(' ;\n', sinCabecera).error).toBe('No hay filas con datos')
  })
})
