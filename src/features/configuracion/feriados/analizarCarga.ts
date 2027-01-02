/*
 * Lectura de la carga masiva de feriados: reglas de fila, clase y fecha propias de feriados.
 * La lectura del texto (CSV o celdas de Excel) vive en `shared/cargaTabular`.
 */
import { validarFechaIso, validarNombre } from '../../../shared/validacion'
import {
  leerFecha as leerFechaCarga,
  leerFilasCarga,
  normalizar,
} from '../../../shared/cargaTabular/cargaTabular'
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

/** El backend admite años de 2000 a 2100. */
export function validarFechaFeriado(fecha: string): string | null {
  const error = validarFechaIso(fecha)
  if (error) return error
  return fecha >= '2000-01-01' && fecha <= '2100-12-31'
    ? null
    : 'El año debe estar entre 2000 y 2100'
}

/** Fecha de la carga: el formato de `shared`, más el rango de años de feriados. */
export function leerFecha(texto: string): { fecha: string; error: string | null } {
  const { fecha, error } = leerFechaCarga(texto)
  return error ? { fecha, error } : { fecha, error: validarFechaFeriado(fecha) }
}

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

export function analizarCarga(texto: string): Analisis {
  const lectura = leerFilasCarga(texto, {
    maximoBytes: MAXIMO_BYTES,
    maximoFilas: MAXIMO_FILAS,
    esCabecera,
  })
  if (lectura.error) return { filas: [], error: lectura.error }
  const filas = lectura.filas.map((f) => leerFila(f.celdas, f.numero))
  return { filas: marcarRepetidas(filas), error: null }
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
