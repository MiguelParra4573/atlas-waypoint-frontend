import { describe, expect, it } from 'vitest'
import {
  normalizarPlaca,
  tieneAutoInterseccion,
  validarCapacidad,
  validarCarga,
  validarCedula,
  validarCodigoRol,
  validarCorreo,
  validarFechaIso,
  validarHora,
  validarImei,
  validarLatitud,
  validarLicencia,
  validarLongitud,
  validarNombre,
  validarNombrePersona,
  validarPlaca,
  validarRadio,
  validarRangoHorario,
  validarTexto,
  validarVelocidad,
  validarVentana,
  validarVertices,
} from './index'

/** Cédula válida construida con el algoritmo módulo 10 a partir de nueve dígitos. */
function cedulaCon(base: string): string {
  const coef = [2, 1, 2, 1, 2, 1, 2, 1, 2]
  const suma = coef.reduce((acc, c, i) => {
    const p = c * Number(base[i])
    return acc + (p > 9 ? p - 9 : p)
  }, 0)
  return base + String((10 - (suma % 10)) % 10)
}

/** IMEI válido: 14 dígitos más el de control de Luhn. */
function imeiCon(base: string): string {
  let suma = 0
  for (let i = 0; i < 14; i++) {
    let d = Number(base[13 - i])
    if (i % 2 === 0) {
      d *= 2
      if (d > 9) d -= 9
    }
    suma += d
  }
  return base + String((10 - (suma % 10)) % 10)
}

describe('placa', () => {
  it.each(['ABC-123', 'PBA-1234', 'abc-123', ' gxy-0001 '])('acepta %s', (p) => {
    expect(validarPlaca(p)).toBeNull()
  })
  it.each(['ABC-12345', 'ZZ-123', '1BC-123', 'DBC-123', 'ABC123', 'ABC-12', 'abc 12', ''])(
    'rechaza "%s"',
    (p) => {
      expect(validarPlaca(p)).not.toBeNull()
    },
  )
  it('normaliza a mayúsculas', () => {
    expect(normalizarPlaca(' abc-123 ')).toBe('ABC-123')
  })
  it('dice el formato esperado', () => {
    expect(validarPlaca('xx')).toBe('Placa inválida: formato ABC-1234 y letra de provincia')
  })
})

describe('cédula', () => {
  it('acepta la de la ficha y las generadas', () => {
    expect(validarCedula('1710034065')).toBeNull()
    expect(validarCedula(cedulaCon('171003406'))).toBeNull()
    expect(validarCedula(cedulaCon('090123456'))).toBeNull()
    expect(validarCedula(cedulaCon('300123456'))).toBeNull()
    expect(validarCedula('171003406-5')).toBeNull()
  })
  it('rechaza verificador, provincia, tercer dígito y largo', () => {
    expect(validarCedula('1710034066')).not.toBeNull()
    expect(validarCedula(cedulaCon('251003406'))).not.toBeNull()
    expect(validarCedula(cedulaCon('001003406'))).not.toBeNull()
    expect(validarCedula(cedulaCon('176003406'))).not.toBeNull()
    expect(validarCedula('171003406')).not.toBeNull()
    expect(validarCedula('17100340ab')).not.toBeNull()
    expect(validarCedula('')).not.toBeNull()
  })
})

describe('IMEI', () => {
  it('acepta uno con Luhn correcto', () => {
    expect(validarImei('490154203237518')).toBeNull()
    expect(validarImei(imeiCon('35209900176148'))).toBeNull()
  })
  it('rechaza Luhn incorrecto y formato', () => {
    expect(validarImei('490154203237519')).not.toBeNull()
    expect(validarImei('49015420323751')).not.toBeNull()
    expect(validarImei('49015420323751a')).not.toBeNull()
    expect(validarImei('')).not.toBeNull()
  })
})

describe('correo', () => {
  it.each(['a@b.co', 'nombre.apellido@empresa.com.ec'])('acepta %s', (c) => {
    expect(validarCorreo(c)).toBeNull()
  })
  it.each(['', 'a@b', 'a b@c.com', '@c.com', 'a@.com', `${'a'.repeat(250)}@b.com`])(
    'rechaza "%s"',
    (c) => {
      expect(validarCorreo(c)).not.toBeNull()
    },
  )
})

describe('coordenadas de Ecuador', () => {
  it('acepta Quito y los bordes', () => {
    expect(validarLatitud('-0.18')).toBeNull()
    expect(validarLatitud('-5,02')).toBeNull()
    expect(validarLatitud('1.46')).toBeNull()
    expect(validarLongitud('-78.47')).toBeNull()
    expect(validarLongitud('-81.1')).toBeNull()
    expect(validarLongitud('-75.18')).toBeNull()
  })
  it('rechaza Bogotá y texto', () => {
    expect(validarLatitud('4.6')).not.toBeNull()
    expect(validarLongitud('-74.08')).not.toBeNull()
    expect(validarLatitud('abc')).not.toBeNull()
    expect(validarLatitud('')).not.toBeNull()
    expect(validarLongitud('')).not.toBeNull()
  })
})

describe('texto', () => {
  it('nombre 1..120 sin solo espacios', () => {
    expect(validarNombre('Ana')).toBeNull()
    expect(validarNombre('a'.repeat(120))).toBeNull()
    expect(validarNombre('   ')).not.toBeNull()
    expect(validarNombre('a'.repeat(121))).not.toBeNull()
  })
  it('nombre con alguna letra o número y máximo propio', () => {
    expect(validarNombre('Zona 1')).toBeNull()
    expect(validarNombre('!!! ---')).toBe('El nombre debe incluir alguna letra o número')
    expect(validarNombre('a'.repeat(101), 'El nombre', 100)).toBe(
      'El nombre admite hasta 100 caracteres',
    )
  })
  it.each(['José Ñúñez', "O'Connor", 'D’Angelo', 'Ana-María', 'Juan P. Pérez', 'Jose\u0301'])(
    'nombre de persona válido: %s',
    (nombre) => {
      expect(validarNombrePersona(nombre)).toBeNull()
    },
  )
  it.each(['', '   ', '1234!!', 'Juan2', '...', "'-", 'Ana@', 'a'.repeat(121)])(
    'nombre de persona inválido: "%s"',
    (nombre) => {
      expect(validarNombrePersona(nombre)).not.toBeNull()
    },
  )
  it('texto con máximo', () => {
    expect(validarTexto('Camión', 'El tipo', 10)).toBeNull()
    expect(validarTexto('', 'El tipo', 10)).toBe('El tipo es obligatorio')
    expect(validarTexto('x'.repeat(11), 'El tipo', 10)).not.toBeNull()
  })
  it('código de rol', () => {
    expect(validarCodigoRol('ADMIN_2')).toBeNull()
    expect(validarCodigoRol('ab')).toBeNull()
    expect(validarCodigoRol('A')).not.toBeNull()
    expect(validarCodigoRol('A'.repeat(21))).not.toBeNull()
    expect(validarCodigoRol('A-B')).not.toBeNull()
    expect(validarCodigoRol('')).not.toBeNull()
  })
  it('licencia', () => {
    expect(validarLicencia('B123')).toBeNull()
    expect(validarLicencia('B 123')).not.toBeNull()
    expect(validarLicencia('')).not.toBeNull()
  })
})

describe('rangos numéricos', () => {
  it('velocidad 5..200', () => {
    expect(validarVelocidad('5')).toBeNull()
    expect(validarVelocidad('200')).toBeNull()
    expect(validarVelocidad('4')).not.toBeNull()
    expect(validarVelocidad('201')).not.toBeNull()
    expect(validarVelocidad('60.5')).not.toBeNull()
  })
  it('radio 10..5000', () => {
    expect(validarRadio('10')).toBeNull()
    expect(validarRadio('5000')).toBeNull()
    expect(validarRadio('9')).not.toBeNull()
    expect(validarRadio('5001')).not.toBeNull()
    expect(validarRadio('x')).not.toBeNull()
  })
  it('capacidad > 0 entera', () => {
    expect(validarCapacidad('1')).toBeNull()
    expect(validarCapacidad('100000')).toBeNull()
    expect(validarCapacidad('0')).not.toBeNull()
    expect(validarCapacidad('-5')).not.toBeNull()
    expect(validarCapacidad('100001')).not.toBeNull()
  })
  it('carga entera 1..100000', () => {
    expect(validarCarga('1')).toBeNull()
    expect(validarCarga('100000')).toBeNull()
    expect(validarCarga('100001')).not.toBeNull()
    expect(validarCarga('0.5')).not.toBeNull()
    expect(validarCarga('12,5')).not.toBeNull()
    expect(validarCarga('0')).not.toBeNull()
    expect(validarCarga('')).not.toBeNull()
    expect(validarCarga('mucha')).not.toBeNull()
  })
})

describe('ventana', () => {
  it('el fin debe ser posterior al inicio', () => {
    expect(validarVentana('2026-01-01T08:00', '2026-01-01T09:00')).toBeNull()
    expect(validarVentana('2026-01-01T08:00', '2026-01-01T08:00')).not.toBeNull()
    expect(validarVentana('2026-01-01T09:00', '2026-01-01T08:00')).not.toBeNull()
  })
  it('no opina si falta un extremo', () => {
    expect(validarVentana('', '2026-01-01T08:00')).toBeNull()
  })
})

describe('polígono', () => {
  const cuadrado = [
    { lat: -0.1, lon: -78.5 },
    { lat: -0.1, lon: -78.4 },
    { lat: -0.2, lon: -78.4 },
    { lat: -0.2, lon: -78.5 },
  ]
  it('acepta un cuadrado', () => {
    expect(validarVertices(cuadrado)).toBeNull()
  })
  it('rechaza menos de 3 vértices', () => {
    expect(validarVertices(cuadrado.slice(0, 2))).not.toBeNull()
  })
  it('rechaza un moño con aristas cruzadas', () => {
    const [a, b, c, d] = cuadrado
    const moño = [a!, c!, b!, d!]
    expect(tieneAutoInterseccion(moño)).toBe(true)
    expect(validarVertices(moño)).toBe('El polígono no puede cruzarse consigo mismo')
  })
  it('rechaza vértices fuera de Ecuador', () => {
    expect(validarVertices([{ lat: 4.6, lon: -74.08 }, ...cuadrado.slice(1)])).not.toBeNull()
  })
})

describe('horario y fecha', () => {
  it('validarHora exige HH:mm de 24 horas', () => {
    expect(validarHora('08:30', 'La hora')).toBeNull()
    expect(validarHora('', 'La hora')).toBe('La hora es obligatoria')
    expect(validarHora('24:00', 'La hora')).toBe('La hora debe tener formato HH:mm')
    expect(validarHora('8:30', 'La hora')).toBe('La hora debe tener formato HH:mm')
  })

  it('validarRangoHorario exige fin posterior al inicio', () => {
    expect(validarRangoHorario('08:00', '12:00')).toBeNull()
    expect(validarRangoHorario('12:00', '12:00')).toBe(
      'La hora de fin debe ser posterior a la de inicio',
    )
    expect(validarRangoHorario('', '12:00')).toBeNull()
  })

  it('validarFechaIso acepta solo fechas reales AAAA-MM-DD', () => {
    expect(validarFechaIso('2026-12-30')).toBeNull()
    expect(validarFechaIso('')).toBe('La fecha es obligatoria')
    expect(validarFechaIso('2026-02-30')).toBe('La fecha debe tener formato AAAA-MM-DD')
    expect(validarFechaIso('30/12/2026')).toBe('La fecha debe tener formato AAAA-MM-DD')
  })
})
