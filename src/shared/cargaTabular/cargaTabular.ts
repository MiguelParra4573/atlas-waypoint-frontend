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
  /** Las celdas de la cabecera, si la había: sirven para saber en qué orden vienen las columnas. */
  cabecera?: string[]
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

/**
 * `2027-01-31`, `31/01/2027` o `31-1-2027`: el día va primero; nunca se lee mes/día. Con
 * `anioCorto` vale además `31/1/27`, como abrevia Excel.
 */
export function leerFecha(
  texto: string,
  { anioCorto = false } = {},
): { fecha: string; error: string | null } {
  const limpio = texto.trim()
  if (limpio === '') return { fecha: limpio, error: 'Falta la fecha' }
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(limpio)
  const local = (
    anioCorto ? /^(\d{1,2})([/-])(\d{1,2})\2(\d{4}|\d{2})$/ : /^(\d{1,2})([/-])(\d{1,2})\2(\d{4})$/
  ).exec(limpio)
  if (!iso && !local) {
    return { fecha: limpio, error: 'Fecha no reconocida: escríbela como día/mes/año (31/01/2027)' }
  }
  const [escrito = '', mes = '', dia = ''] = iso ? iso.slice(1) : [local![4], local![3], local![1]]
  const anio = escrito.length === 2 ? `20${escrito}` : escrito
  if (Number(mes) < 1 || Number(mes) > 12) {
    const pista = local ? ': el día va primero (día/mes/año)' : ''
    return { fecha: limpio, error: `El mes ${Number(mes)} no existe${pista}` }
  }
  const fecha = `${anio}-${dos(mes)}-${dos(dia)}`
  if (validarFechaIso(fecha)) return { fecha: limpio, error: 'Ese día no existe en el calendario' }
  return { fecha, error: null }
}

/** `8:00`, `08:00:00` u `8:00 a. m.` como `HH:mm`; `null` si no es una hora. */
export function leerHora(texto: string): string | null {
  const partes = /^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?(?:\s*([ap])\.?\s*m\.?)?$/i.exec(texto.trim())
  if (!partes) return null
  const [, escritas = '', minutos, franja] = partes
  let horas = Number(escritas)
  if (franja) {
    if (horas < 1 || horas > 12) return null
    horas = (horas % 12) + (franja.toLowerCase() === 'p' ? 12 : 0)
  } else if (horas > 23) return null
  return `${dos(String(horas))}:${minutos}`
}

/**
 * Un número como lo copia Excel: punto o coma decimal y, si acaso, separador de miles. Devuelve el
 * número con punto decimal, o `null` si no lo es o si se puede leer de dos formas: `1.234` puede
 * ser mil doscientos treinta y cuatro o uno coma dos.
 */
export function leerDecimal(texto: string): string | null {
  const limpio = texto.trim()
  if (/^\d+$/.test(limpio)) return limpio
  const conMiles = /^([1-9]\d{0,2}([.,\s])\d{3}(?:\2\d{3})*)(?:(?!\2)[.,](\d+))?$/.exec(limpio)
  if (conMiles) {
    const [, entero = '', separador = '', decimales] = conMiles
    const grupos = entero.split(separador)
    if (grupos.length === 2 && decimales === undefined && /[.,]/.test(separador)) return null
    return grupos.join('') + (decimales ? `.${decimales}` : '')
  }
  const simple = /^(\d+)[.,](\d+)$/.exec(limpio)
  return simple ? `${simple[1]}.${simple[2]}` : null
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
  const cabecera =
    conDatos[0] && limites.esCabecera(conDatos[0].celdas) ? conDatos.shift()?.celdas : undefined
  if (conDatos.length === 0) return fallo('No hay filas con datos')
  if (conDatos.length > limites.maximoFilas) {
    return fallo(`Hay ${conDatos.length} filas; el máximo es ${limites.maximoFilas}`)
  }
  return {
    filas: conDatos.map(({ celdas, numero }) => ({ numero, celdas })),
    error: null,
    ...(cabecera && { cabecera }),
  }
}
