/*
 * Lectura de tablas pegadas o en CSV (texto de Excel). Sin red ni React. Las fechas se leen
 * como texto (`YYYY-MM-DD`), nunca como hora local. Las reglas de cada pantalla van en su carpeta.
 */
import { validarFechaIso } from '../validacion'

export const EXPLICACION_XLSX =
  'No leemos archivos de Excel (.xlsx). En Excel usa «Guardar como» y elige «CSV UTF-8», ' +
  'o copia las celdas y pégalas en el cuadro.'

export interface FilaLeida {
  /** Fila en la hoja de origen, contando desde 1 la cabecera y las vacías. */
  numero: number
  celdas: string[]
}

export interface LecturaCarga {
  filas: FilaLeida[]
  /** Problema de todo el envío; con él no hay filas. */
  error: string | null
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
  return { fecha, error: null }
}

/** Minúsculas y sin tildes, para comparar lo que la persona escribe. */
export const normalizar = (texto: string) =>
  texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export interface LimitesCarga {
  maximoBytes: number
  maximoFilas: number
  /** Si la primera fila con datos es cabecera y no debe contarse. */
  esCabecera: (celdas: string[]) => boolean
}

/**
 * Lee el texto, salta la cabecera y las filas vacías. Devuelve las filas con datos con su
 * número de hoja, o el error de todo el envío (tamaño, comilla sin cerrar, vacío, demasiadas).
 */
export function leerFilasCarga(texto: string, limites: LimitesCarga): LecturaCarga {
  const limpio = texto.replace(/^\uFEFF/, '')
  const fallo = (error: string): LecturaCarga => ({ filas: [], error })
  if (new TextEncoder().encode(limpio).length > limites.maximoBytes) {
    return fallo(`El texto supera los ${limites.maximoBytes / 1000} kB`)
  }
  const { filas, comillaSinCerrar } = separarCsv(limpio, detectarSeparador(limpio))
  if (comillaSinCerrar !== null) {
    return fallo(`Hay una comilla sin cerrar en la fila ${comillaSinCerrar}`)
  }
  const conDatos = filas
    .map((celdas, i) => ({ celdas, numero: i + 1 }))
    .filter(({ celdas }) => celdas.some((c) => c.trim() !== ''))
  if (conDatos[0] && limites.esCabecera(conDatos[0].celdas)) conDatos.shift()
  if (conDatos.length === 0) return fallo('No hay filas con datos')
  if (conDatos.length > limites.maximoFilas) {
    return fallo(`Hay ${conDatos.length} filas; el máximo es ${limites.maximoFilas}`)
  }
  return { filas: conDatos.map(({ celdas, numero }) => ({ numero, celdas })), error: null }
}
