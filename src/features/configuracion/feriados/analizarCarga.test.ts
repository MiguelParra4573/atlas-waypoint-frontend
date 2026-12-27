import { describe, expect, it } from 'vitest'
import {
  analizarCarga,
  decodificar,
  detectarSeparador,
  esLibroExcel,
  leerClase,
  leerFecha,
  MAXIMO_BYTES,
  plantillaCsv,
  separarCsv,
} from './analizarCarga'

const unaFila = (texto: string) => analizarCarga(texto).filas[0]!

describe('separadores y comillas', () => {
  it.each([
    ['tabulador', '2027-01-01\tAño Nuevo\tFeriado'],
    ['punto y coma', '2027-01-01;Año Nuevo;Feriado'],
    ['coma', '2027-01-01,Año Nuevo,Feriado'],
  ])('lee con %s', (_, texto) => {
    expect(unaFila(texto)).toMatchObject({
      fecha: '2027-01-01',
      nombre: 'Año Nuevo',
      clase: 'FERIADO',
      error: null,
    })
  })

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
    expect(unaFila('2027-05-24;"Batalla de\nPichincha"').nombre).toBe('Batalla de Pichincha')
  })

  it('una comilla sin cerrar detiene todo el envío', () => {
    expect(analizarCarga('2027-01-01;A\n2027-01-02;"B').error).toBe(
      'Hay una comilla sin cerrar en la fila 2',
    )
  })

  it('tolera las celdas vacías de más y rechaza las columnas con datos de más', () => {
    expect(unaFila('2027-01-01;A;Feriado;;').error).toBeNull()
    expect(unaFila('2027-01-01,Quito, ciudad,Feriado').error).toMatch(/más de 3 columnas/)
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

  it('el BOM de un texto pegado no daña la primera celda', () => {
    expect(unaFila('\uFEFF2027-01-01;A').error).toBeNull()
  })

  it('reconoce un libro de Excel por nombre o por contenido', () => {
    expect(esLibroExcel('feriados.XLSX', new Uint8Array())).toBe(true)
    expect(esLibroExcel('a.csv', new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toBe(true)
    expect(esLibroExcel('a.csv', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]))).toBe(true)
    expect(esLibroExcel('a.csv', new TextEncoder().encode('fecha'))).toBe(false)
  })
})

describe('cabecera y filas', () => {
  it.each(['fecha;nombre;clase', 'Fecha;Nombre', 'FECHA DEL FERIADO;Nombre', 'Día;Nombre'])(
    'salta la cabecera «%s» y conserva el número de fila de la hoja',
    (cabecera) => {
      const { filas } = analizarCarga(`${cabecera}\r\n;;\r\n2027-01-01;A\r\n`)
      expect(filas.map((f) => f.numero)).toEqual([3])
    },
  )

  it('sin cabecera la primera fila es un dato', () => {
    expect(unaFila('2027-01-01;A').numero).toBe(1)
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
    ['31/12/1999', /entre 2000 y 2100/],
    ['2101-01-01', /entre 2000 y 2100/],
  ])('rechaza «%s»', (texto, mensaje) => {
    expect(leerFecha(texto).error).toMatch(mensaje)
  })
})

describe('clase y nombre', () => {
  it.each([
    ['', 'FERIADO'],
    ['feriado', 'FERIADO'],
    ['SUSPENSIÓN', 'SUSPENSION'],
    ['Suspension', 'SUSPENSION'],
    ['SUSPENSION', 'SUSPENSION'],
    ['puente', null],
  ])('la clase «%s» se lee como %s', (texto, clase) => {
    expect(leerClase(texto)).toBe(clase)
  })

  it('marca la clase desconocida y el nombre vacío o largo', () => {
    expect(unaFila('2027-01-01;A;puente').error).toMatch(/Clase no reconocida/)
    expect(unaFila('2027-01-01;').error).toBe('El nombre es obligatorio')
    expect(unaFila(`2027-01-01;${'a'.repeat(121)}`).error).toMatch(/hasta 120/)
  })
})

describe('repetidas y límites', () => {
  it('marca la fecha repetida, aunque se escriba distinto, desde la segunda vez', () => {
    const { filas } = analizarCarga('2027-01-01;A\n1/1/2027;B')
    expect(filas.map((f) => f.error)).toEqual([null, 'Repite la fecha de la fila 1'])
  })

  it('una fila con otro error no cuenta como primera aparición', () => {
    const { filas } = analizarCarga('2027-01-01;\n2027-01-01;B')
    expect(filas[1]!.error).toBeNull()
  })

  const filas = (n: number) =>
    Array.from({ length: n }, (_, i) => {
      const fecha = new Date(Date.UTC(2028, 0, 1 + i)).toISOString().slice(0, 10)
      return `${fecha};Día ${i}`
    }).join('\n')

  it('admite 366 filas y no 367', () => {
    expect(analizarCarga(`fecha;nombre\n${filas(366)}`).filas).toHaveLength(366)
    expect(analizarCarga(filas(367))).toEqual({
      filas: [],
      error: 'Hay 367 filas; el máximo es 366',
    })
  })

  it('rechaza más de 200 kB y un texto sin datos', () => {
    expect(analizarCarga('a'.repeat(MAXIMO_BYTES + 1)).error).toBe('El texto supera los 200 kB')
    expect(analizarCarga('fecha;nombre\n;;\n').error).toBe('No hay filas con datos')
  })
})

describe('plantilla', () => {
  it('lleva BOM, punto y coma y filas que se leen sin errores', () => {
    const csv = plantillaCsv(2027)

    expect(csv.startsWith('\uFEFFfecha;nombre;clase\r\n')).toBe(true)
    const { filas } = analizarCarga(csv)
    expect(filas.map((f) => [f.clase, f.error])).toEqual([
      ['FERIADO', null],
      ['SUSPENSION', null],
    ])
  })
})
