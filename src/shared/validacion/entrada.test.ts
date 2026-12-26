import { describe, expect, it } from 'vitest'
import {
  filtrarCedula,
  filtrarCodigo,
  filtrarCoordenada,
  filtrarCorreo,
  filtrarEntero,
  filtrarImei,
  filtrarNombrePersona,
  filtrarPlaca,
} from './entrada'

describe('filtrarPlaca', () => {
  it.each([
    ['p', 'P'],
    ['pba', 'PBA'],
    ['pba1', 'PBA-1'],
    ['pba-', 'PBA-'],
    ['pba1234', 'PBA-1234'],
    ['PBA-1234', 'PBA-1234'],
    [' pba 1234 ', 'PBA-1234'],
    ['pba-12345', 'PBA-1234'],
    ['pbax1234', 'PBA-1234'],
    ['1', ''],
    ['pb1', 'PB'],
    ['pb-', 'PB'],
    ['-', ''],
    ['', ''],
  ])('escribir o pegar "%s" deja "%s"', (texto, esperado) => {
    expect(filtrarPlaca(texto, '')).toBe(esperado)
  })

  it('borrar hacia atrás no vuelve a poner el guion', () => {
    expect(filtrarPlaca('PBA-', 'PBA-1')).toBe('PBA-')
    expect(filtrarPlaca('PBA', 'PBA-')).toBe('PBA')
  })

  it('borrar una letra de una placa completa conserva los dígitos', () => {
    expect(filtrarPlaca('PA-1234', 'PBA-1234')).toBe('PA-1234')
  })
})

describe('identificadores', () => {
  it.each([
    ['171003406-5', '1710034065'],
    ['17 1003 4065', '1710034065'],
    ['17100340659999', '1710034065'],
    ['17a', '17'],
  ])('cédula "%s" deja "%s"', (texto, esperado) => {
    expect(filtrarCedula(texto, '')).toBe(esperado)
  })

  it.each([
    ['49-015420-323751-8', '490154203237518'],
    ['4901 5420-3237 518', '490154203237518'],
    ['4901542032375189', '490154203237518'],
    ['abc', ''],
  ])('IMEI "%s" deja "%s"', (texto, esperado) => {
    expect(filtrarImei(texto, '')).toBe(esperado)
  })

  it.each([
    ['nuevo', 'NUEVO'],
    ['a-b c', 'ABC'],
    ['bus_1', 'BUS_1'],
    ['ñandú', 'AND'],
    ['a-'.repeat(25), 'A'.repeat(20)],
  ])('código "%s" deja "%s"', (texto, esperado) => {
    expect(filtrarCodigo(texto, '')).toBe(esperado)
  })

  it('el correo pierde los espacios', () => {
    expect(filtrarCorreo(' ana @atlas.demo ', '')).toBe('ana@atlas.demo')
  })
})

describe('filtrarNombrePersona', () => {
  it.each(['José Ñúñez', "O'Connor", 'D’Angelo', 'Ana-María', 'Juan P. Pérez', 'Ana '])(
    'deja "%s" tal cual',
    (nombre) => {
      expect(filtrarNombrePersona(nombre, '')).toBe(nombre)
    },
  )

  it('conserva las tildes escritas como marca aparte', () => {
    expect(filtrarNombrePersona('Jose\u0301', '')).toBe('Jose\u0301')
  })

  it.each([
    ['1234!!', ''],
    ['Juan2', 'Juan'],
    ['Ana@', 'Ana'],
    ['Ana\tPérez', 'Ana Pérez'],
  ])('"%s" deja "%s"', (texto, esperado) => {
    expect(filtrarNombrePersona(texto, '')).toBe(esperado)
  })
})

describe('filtrarEntero', () => {
  const filtro = filtrarEntero(6)

  it.each(['', '0', '1500', '100000'])('admite "%s"', (texto) => {
    expect(filtro(texto, '1')).toBe(texto)
  })

  it('admite espacios alrededor al pegar', () => {
    expect(filtro(' 300 ', '')).toBe('300')
  })

  it.each(['1.5', '12,5', '-3', '1e3', '+4', 'abc', '1000000'])(
    'ignora "%s" y conserva el valor anterior',
    (texto) => {
      expect(filtro(texto, '15')).toBe('15')
    },
  )

  it('deja acortar un valor cargado que ya excede el máximo', () => {
    expect(filtro('1234567', '12345678')).toBe('1234567')
  })
})

describe('filtrarCoordenada', () => {
  it.each(['', '-', '-0', '-0.', '-0,1', '-78.467838', '1.46'])('admite "%s"', (texto) => {
    expect(filtrarCoordenada(texto, '9')).toBe(texto)
  })

  it('recorta a 6 decimales lo pegado', () => {
    expect(filtrarCoordenada('-0.180653499', '')).toBe('-0.180653')
    expect(filtrarCoordenada(' -78,4678389 ', '')).toBe('-78,467838')
  })

  it.each(['a', '--1', '1-', '-0..1', '-0.1,2', '1234', '-0.18, -78.47'])(
    'ignora "%s"',
    (texto) => {
      expect(filtrarCoordenada(texto, '-0.1')).toBe('-0.1')
    },
  )
})
