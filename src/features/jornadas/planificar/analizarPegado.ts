/*
 * De lo pegado a las filas de la lista: columnas y formatos de Excel en Ecuador. Lo que no se
 * entiende se deja como está escrito, para que la revisión lo marque en su fila.
 */
import {
  leerDecimal,
  leerFecha,
  leerFilasCarga,
  leerHora,
  normalizar,
} from '../../../shared/cargaTabular/cargaTabular'
import type { FilaEnviada, Lugar } from './planificarApi'

export const MAXIMO_FILAS = 500
export const MAXIMO_BYTES = 250_000

/** En el orden en que se esperan si no hay encabezado. */
export const CAMPOS = [
  'date',
  'plate',
  'code',
  'recipient',
  'address',
  'cargoKg',
  'windowStart',
  'windowEnd',
] as const
export type Campo = (typeof CAMPOS)[number]
export type Valores = Record<Campo, string>

export const NOMBRE_CAMPO: Record<Campo, string> = {
  date: 'Fecha',
  plate: 'Placa',
  code: 'Código',
  recipient: 'Destinatario',
  address: 'Dirección',
  cargoKg: 'Peso (kg)',
  windowStart: 'Desde',
  windowEnd: 'Hasta',
}

const OPCIONALES: readonly Campo[] = ['windowStart', 'windowEnd']

const ALIAS: Readonly<Record<string, Campo>> = {
  fecha: 'date',
  'fecha de entrega': 'date',
  dia: 'date',
  placa: 'plate',
  vehiculo: 'plate',
  codigo: 'code',
  'codigo de paquete': 'code',
  guia: 'code',
  destinatario: 'recipient',
  cliente: 'recipient',
  nombre: 'recipient',
  direccion: 'address',
  'direccion de entrega': 'address',
  peso: 'cargoKg',
  'peso kg': 'cargoKg',
  kg: 'cargoKg',
  carga: 'cargoKg',
  desde: 'windowStart',
  'hora desde': 'windowStart',
  hasta: 'windowEnd',
  'hora hasta': 'windowEnd',
}

const columnaDe = (celda: string): Campo | undefined => {
  const nombre = normalizar(celda)
    .replace(/[^a-z]+/g, ' ')
    .trim()
  return Object.hasOwn(ALIAS, nombre) ? ALIAS[nombre] : undefined
}

const esCabecera = (celdas: string[]) => celdas.filter((c) => columnaDe(c)).length >= 2

const sinKg = (peso: string) => peso.trim().replace(/\s*kgs?\.?$/i, '')
const fechaDe = (texto: string) => leerFecha(texto, { anioCorto: true })

/** La celda como se muestra en la revisión: fecha y hora ya interpretadas, si se pudo. */
function limpiar(campo: Campo, celda: string): string {
  const texto = celda.replace(/[\r\n\t]+/g, ' ').trim()
  if (campo === 'date') {
    const { fecha, error } = fechaDe(texto)
    return error ? texto : fecha.split('-').reverse().join('/')
  }
  if (campo === 'plate') return texto.toUpperCase()
  if (campo === 'windowStart' || campo === 'windowEnd') return leerHora(texto) ?? texto
  return texto
}

export interface FilaPegada {
  /** Fila de la hoja, contando desde 1 el encabezado y las vacías. */
  numero: number
  valores: Valores
}

export function analizarPegado(texto: string): { filas: FilaPegada[]; error: string | null } {
  const lectura = leerFilasCarga(texto, {
    maximoBytes: MAXIMO_BYTES,
    maximoFilas: MAXIMO_FILAS,
    esCabecera,
  })
  const fallo = (error: string) => ({ filas: [], error })
  if (lectura.error) return fallo(lectura.error)

  const { cabecera } = lectura
  const columnas = CAMPOS.map((campo, i) =>
    cabecera ? cabecera.findIndex((c) => columnaDe(c) === campo) : i,
  )
  const faltan = CAMPOS.filter((c, i) => columnas[i] === -1 && !OPCIONALES.includes(c))
  if (faltan.length > 0) {
    return fallo(`En el encabezado faltan: ${faltan.map((c) => NOMBRE_CAMPO[c]).join(', ')}`)
  }
  const ancha =
    !cabecera &&
    lectura.filas.find((f) => f.celdas.slice(CAMPOS.length).some((c) => c.trim() !== ''))
  if (ancha) {
    return fallo(
      `La fila ${ancha.numero} tiene más de ${CAMPOS.length} columnas. Si vienen en otro orden, ` +
        'copia también el encabezado.',
    )
  }
  const filas = lectura.filas.map(({ numero, celdas }) => ({
    numero,
    valores: Object.fromEntries(
      CAMPOS.map((campo, i) => [campo, limpiar(campo, celdas[columnas[i] ?? -1] ?? '')]),
    ) as Valores,
  }))
  return { filas, error: null }
}

/** `YYYY-MM-DD`, o `null` si lo escrito no es una fecha. */
export function fechaIso(texto: string): string | null {
  const { fecha, error } = fechaDe(texto)
  return error ? null : fecha
}

/** El servidor podría leer `1.234` como uno coma dos: se pide que se aclare antes de guardar. */
export function avisoDePeso(texto: string): string | null {
  const peso = sinKg(texto)
  return leerDecimal(peso) === null && /^\d{1,3}[.,]\d{3}$/.test(peso)
    ? `No sabemos si «${peso}» son miles o decimales: escríbelo sin separador de miles`
    : null
}

export function aEnviar(valores: Valores, lugar: Lugar | null): FilaEnviada {
  const hora = (texto: string) => leerHora(texto) ?? texto.trim()
  const desde = hora(valores.windowStart)
  const hasta = hora(valores.windowEnd)
  return {
    date: fechaDe(valores.date).fecha,
    plate: valores.plate.trim().toUpperCase(),
    code: valores.code.trim(),
    recipient: valores.recipient.trim(),
    address: valores.address.trim(),
    cargoKg: leerDecimal(sinKg(valores.cargoKg)) ?? valores.cargoKg.trim(),
    ...(desde && { windowStart: desde }),
    ...(hasta && { windowEnd: hasta }),
    ...(lugar && { lat: lugar.lat, lon: lugar.lon }),
  }
}
