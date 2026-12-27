/*
 * Lectura de la carga masiva de feriados: texto de un CSV o celdas pegadas de Excel. Sin red ni
 * React. Las fechas se tratan siempre como texto (`YYYY-MM-DD`), nunca como hora local.
 */
import { validarFechaIso, validarNombre } from '../../../shared/validacion'
import type { ClaseFeriado } from './feriadosApi'

export const MAXIMO_FILAS = 366
export const MAXIMO_BYTES = 200_000

export interface FilaCarga {
  /** Fila en la hoja de origen, contando desde 1 la cabecera y las vacías. */
  numero: number
  /** `YYYY-MM-DD`, o lo escrito si no se pudo leer. */
  fecha: string
  fechaValida: boolean
  nombre: string
  /** `null` si la clase escrita no se reconoce. */
  clase: ClaseFeriado | null
  claseTexto: string
  error: string | null
}

export interface Analisis {
  filas: FilaCarga[]
  /** Problema de todo el envío; con él no hay filas. */
  error: string | null
}

export const EXPLICACION_XLSX =
  'No leemos archivos de Excel (.xlsx). En Excel usa «Guardar como» y elige «CSV UTF-8», ' +
  'o copia las celdas y pégalas en el cuadro.'

/** El backend admite años de 2000 a 2100. */
export function validarFechaFeriado(fecha: string): string | null {
  const error = validarFechaIso(fecha)
  if (error) return error
  return fecha >= '2000-01-01' && fecha <= '2100-12-31'
    ? null
    : 'El año debe estar entre 2000 y 2100'
}

/** `true` si los primeros bytes son de un libro de Excel (`.xlsx` es un ZIP; `.xls`, OLE). */
export function esLibroExcel(nombre: string, bytes: Uint8Array): boolean {
  const empieza = (...firma: number[]) => firma.every((b, i) => bytes[i] === b)
  return (
    /\.xls[xmb]?$/i.test(nombre) ||
    empieza(0x50, 0x4b, 0x03, 0x04) ||
    empieza(0xd0, 0xcf, 0x11, 0xe0)
  )
}

/** UTF-8 y, si no es válido, windows-1252, que es como Excel guarda los CSV. Quita el BOM. */
export function decodificar(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

/** El primer tabulador, punto y coma o coma de la primera línea con datos: va tras la fecha. */
export function detectarSeparador(texto: string): string {
  const linea = texto.split(/[\r\n]/).find((l) => /[^\s;,"]/.test(l)) ?? ''
  return /[\t;,]/.exec(linea)?.[0] ?? ';'
}

/** Filas y celdas de un CSV (RFC 4180): comillas, `""`, y saltos CRLF, LF o CR. */
export function separarCsv(
  texto: string,
  separador: string,
): { filas: string[][]; comillaSinCerrar: number | null } {
  const filas: string[][] = []
  let fila: string[] = []
  let celda = ''
  let entreComillas = false
  let abiertaEn = 0
  const cerrarFila = () => {
    fila.push(celda)
    filas.push(fila)
    fila = []
    celda = ''
  }
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charAt(i)
    if (entreComillas) {
      if (c !== '"') celda += c
      else if (texto[i + 1] === '"') {
        celda += '"'
        i++
      } else entreComillas = false
    } else if (c === '"' && celda === '') {
      entreComillas = true
      abiertaEn = filas.length + 1
    } else if (c === separador) {
      fila.push(celda)
      celda = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++
      cerrarFila()
    } else celda += c
  }
  if (celda !== '' || fila.length > 0) cerrarFila()
  return { filas, comillaSinCerrar: entreComillas ? abiertaEn : null }
}

const dos = (n: string) => n.padStart(2, '0')

/** `2027-01-31`, `31/01/2027` o `31-1-2027`: el día va primero; nunca se lee mes/día. */
export function leerFecha(texto: string): { fecha: string; error: string | null } {
  const limpio = texto.trim()
  if (limpio === '') return { fecha: limpio, error: 'Falta la fecha' }
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(limpio)
  const local = /^(\d{1,2})([/-])(\d{1,2})\2(\d{4})$/.exec(limpio)
  if (!iso && !local) {
    return { fecha: limpio, error: 'Fecha no reconocida: escríbela como día/mes/año (31/01/2027)' }
  }
  const [anio = '', mes = '', dia = ''] = iso ? iso.slice(1) : [local![4], local![3], local![1]]
  if (Number(mes) < 1 || Number(mes) > 12) {
    const pista = local ? ': el día va primero (día/mes/año)' : ''
    return { fecha: limpio, error: `El mes ${Number(mes)} no existe${pista}` }
  }
  const fecha = `${anio}-${dos(mes)}-${dos(dia)}`
  if (validarFechaIso(fecha)) return { fecha: limpio, error: 'Ese día no existe en el calendario' }
  return { fecha, error: validarFechaFeriado(fecha) }
}

/** Minúsculas y sin tildes, para comparar lo que la persona escribe. */
const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function leerClase(texto: string): ClaseFeriado | null {
  const clase = normalizar(texto.trim())
  if (clase === '' || clase === 'feriado') return 'FERIADO'
  return clase === 'suspension' ? 'SUSPENSION' : null
}

function leerFila(celdas: string[], numero: number): FilaCarga {
  const [textoFecha = '', textoNombre = '', textoClase = '', ...resto] = celdas
  const { fecha, error: errorFecha } = leerFecha(textoFecha)
  const nombre = textoNombre.replace(/[\r\n\t]+/g, ' ').trim()
  const clase = leerClase(textoClase)
  const sobran = resto.some((c) => c.trim() !== '')
  const error =
    (sobran ? 'Hay más de 3 columnas: pon entre comillas el nombre que lleve separador' : null) ??
    errorFecha ??
    validarNombre(nombre) ??
    (clase ? null : 'Clase no reconocida: usa Feriado o Suspensión')
  return {
    numero,
    fecha,
    fechaValida: errorFecha === null,
    nombre,
    clase,
    claseTexto: textoClase.trim(),
    error,
  }
}

const esCabecera = (celdas: string[]) =>
  /^(fecha|date|dia)\b/.test(normalizar((celdas[0] ?? '').trim()))

/** De las filas sin otro error, marca las que repiten la fecha de una anterior. */
function marcarRepetidas(filas: FilaCarga[]): FilaCarga[] {
  const vistas = new Map<string, number>()
  return filas.map((f) => {
    if (f.error) return f
    const primera = vistas.get(f.fecha)
    if (primera !== undefined) {
      return { ...f, error: `Repite la fecha de la fila ${primera}` }
    }
    vistas.set(f.fecha, f.numero)
    return f
  })
}

const fallo = (error: string): Analisis => ({ filas: [], error })

export function analizarCarga(texto: string): Analisis {
  const limpio = texto.replace(/^\uFEFF/, '')
  if (new TextEncoder().encode(limpio).length > MAXIMO_BYTES) {
    return fallo('El texto supera los 200 kB')
  }
  const { filas, comillaSinCerrar } = separarCsv(limpio, detectarSeparador(limpio))
  if (comillaSinCerrar !== null) {
    return fallo(`Hay una comilla sin cerrar en la fila ${comillaSinCerrar}`)
  }
  const conDatos = filas
    .map((celdas, i) => ({ celdas, numero: i + 1 }))
    .filter(({ celdas }) => celdas.some((c) => c.trim() !== ''))
  if (conDatos[0] && esCabecera(conDatos[0].celdas)) conDatos.shift()
  if (conDatos.length === 0) return fallo('No hay filas con datos')
  if (conDatos.length > MAXIMO_FILAS) {
    return fallo(`Hay ${conDatos.length} filas; el máximo es ${MAXIMO_FILAS}`)
  }
  return {
    filas: marcarRepetidas(conDatos.map(({ celdas, numero }) => leerFila(celdas, numero))),
    error: null,
  }
}

/** CSV de ejemplo para Excel en español: BOM UTF-8 y punto y coma. */
export function plantillaCsv(anio: number): string {
  return [
    '\uFEFFfecha;nombre;clase',
    `01/01/${anio};Año Nuevo;Feriado`,
    `02/01/${anio};Suspensión por decisión del Municipio;Suspensión`,
    '',
  ].join('\r\n')
}
