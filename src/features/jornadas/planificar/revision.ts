/* Lo que le pasa a la lista mientras se revisa. Funciones puras: sin React ni red. */
import { normalizar } from '../../../shared/cargaTabular/cargaTabular'
import {
  aEnviar,
  avisoDePeso,
  CAMPOS,
  fechaIso,
  type Campo,
  type FilaPegada,
  type Valores,
} from './analizarPegado'
import type { EstadoFila, Lugar, ResultadoFila } from './planificarApi'

export const PEDIR_DIRECCION = 'Corrige la dirección, elige una sugerencia o márcala en el mapa'

export type Errores = Partial<Record<Campo | 'general', string>>

export interface Fila {
  /** Número en la hoja pegada: no cambia aunque se quiten otras. */
  id: number
  valores: Valores
  /** El de la última revisión. */
  estado: EstadoFila
  errores: Errores
  /** Los campos que se muestran para corregir; no desaparecen mientras se escribe en ellos. */
  conError: Campo[]
  lugar: Lugar | null
  /** El lugar lo eligió la persona: vale también para la misma dirección escrita. */
  elegido: boolean
  candidatos: Lugar[]
  sinRevisar: boolean
}

export const filaNueva = ({ numero, valores }: FilaPegada): Fila => ({
  id: numero,
  valores,
  estado: 'OK',
  errores: {},
  conError: [],
  lugar: null,
  elegido: false,
  candidatos: [],
  sinRevisar: true,
})

const claveDireccion = (direccion: string) => normalizar(direccion).replace(/\s+/g, ' ').trim()

/** Las filas sin ubicar toman el lugar ya elegido para su misma dirección escrita. */
export function heredarLugares(filas: Fila[]): Fila[] {
  const elegidos = new Map(
    filas.flatMap((f) =>
      f.elegido && f.lugar ? [[claveDireccion(f.valores.address), f.lugar] as const] : [],
    ),
  )
  return filas.map((f) => {
    const lugar = f.lugar ? undefined : elegidos.get(claveDireccion(f.valores.address))
    return lugar ? { ...f, lugar, elegido: true } : f
  })
}

export const filasAEnviar = (filas: Fila[]) => filas.map((f) => aEnviar(f.valores, f.lugar))

/** `lat`, `lon` o `location` hablan de la dirección; lo desconocido es de toda la fila. */
function campoDe(nombre: string): Campo | 'general' {
  if (['lat', 'lon', 'location'].includes(nombre)) return 'address'
  return CAMPOS.find((c) => c === nombre) ?? 'general'
}

function conErrores(fila: Fila, lista: { field: string; message: string }[]): Errores {
  const errores: Errores = {}
  for (const { field, message } of lista) errores[campoDe(field)] ??= message
  const peso = avisoDePeso(fila.valores.cargoKg)
  if (peso) errores.cargoKg ??= peso
  return errores
}

const camposDe = (errores: Errores) => CAMPOS.filter((c) => errores[c] !== undefined)

function revisada(fila: Fila, resultado: ResultadoFila | undefined): Fila {
  if (!resultado) return fila
  const errores = conErrores(fila, resultado.errors ?? [])
  const sinUbicar = resultado.status === 'UNRESOLVED'
  const lugar = resultado.location ?? (sinUbicar ? null : fila.lugar)
  const conFallo = resultado.status === 'ERROR' || Object.keys(errores).length > 0
  const estado = conFallo ? 'ERROR' : resultado.status
  if (sinUbicar) errores.address ??= PEDIR_DIRECCION
  const nuevos = resultado.candidates ?? []
  return {
    ...fila,
    estado,
    errores,
    conError: camposDe(errores),
    lugar,
    elegido: fila.elegido && lugar !== null,
    candidatos: nuevos.length > 0 || !fila.elegido ? nuevos : fila.candidatos,
    sinRevisar: false,
  }
}

/** Reparte la respuesta por posición, sin tocar lo escrito. */
export function aplicarRevision(enviadas: Fila[], resultados: ResultadoFila[]): Fila[] {
  const porIndice = new Map(resultados.map((r) => [r.index, r]))
  return enviadas.map((f, i) => revisada(f, porIndice.get(i)))
}

/** Reparte los errores al guardar (`rows[3].address`) entre las filas enviadas. */
export function aplicarRechazos(enviadas: Fila[], campos: Record<string, string>) {
  const porFila = new Map<number, { field: string; message: string }[]>()
  const sueltos: string[] = []
  for (const [campo, message] of Object.entries(campos)) {
    const partes = /^rows\[(\d+)\](?:\.(\w+))?/.exec(campo)
    const indice = partes ? Number(partes[1]) : -1
    if (indice < 0 || indice >= enviadas.length) sueltos.push(message)
    else
      porFila.set(indice, [...(porFila.get(indice) ?? []), { field: partes?.[2] ?? '', message }])
  }
  const filas = enviadas.map((f, i): Fila => {
    const lista = porFila.get(i)
    if (!lista) return f
    const errores = conErrores(f, lista)
    return { ...f, estado: 'ERROR', errores, conError: camposDe(errores) }
  })
  return { filas, marcadas: porFila.size, sueltos }
}

export function editarFila(fila: Fila, campo: Campo, valor: string): Fila {
  const errores = { ...fila.errores }
  delete errores[campo]
  delete errores.general
  const nueva: Fila = {
    ...fila,
    valores: { ...fila.valores, [campo]: valor },
    errores,
    sinRevisar: true,
  }
  // Otra dirección es otro lugar.
  return campo === 'address' ? { ...nueva, lugar: null, elegido: false, candidatos: [] } : nueva
}

/** Si elegir (o deshacer) el lugar de `origen` arrastra también a `f`. */
function leAlcanza(origen: Fila, f: Fila, ubica: boolean): boolean {
  if (f.id === origen.id) return true
  const clave = claveDireccion(origen.valores.address)
  if (clave === '' || claveDireccion(f.valores.address) !== clave) return false
  // Lo que ubicó el servidor no se pisa; lo que eligió la persona se corrige junto.
  return f.elegido || (ubica && f.lugar === null)
}

/** Cuántos paquetes quedarían en el punto que se marque para la fila `id`. */
export function paquetesQueUbica(filas: Fila[], id: number): number {
  const origen = filas.find((f) => f.id === id)
  return origen ? filas.filter((f) => leAlcanza(origen, f, true)).length : 0
}

/**
 * Ubica la fila y las demás con la misma dirección escrita que estén sin ubicar o con un lugar
 * elegido por la persona. Con `null` deshace la elección.
 */
export function elegirLugar(filas: Fila[], id: number, lugar: Lugar | null): Fila[] {
  const origen = filas.find((f) => f.id === id)
  if (!origen) return filas
  return filas.map((f): Fila => {
    if (!leAlcanza(origen, f, lugar !== null)) return f
    const errores = { ...f.errores }
    delete errores.address
    const limpia = Object.keys(errores).length === 0
    if (!lugar) {
      return {
        ...f,
        lugar: null,
        elegido: false,
        estado: limpia ? 'UNRESOLVED' : 'ERROR',
        errores: { ...errores, address: PEDIR_DIRECCION },
        conError: camposDe({ ...errores, address: PEDIR_DIRECCION }),
      }
    }
    return {
      ...f,
      lugar,
      elegido: true,
      estado: limpia ? 'OK' : 'ERROR',
      errores,
      conError: f.conError.filter((c) => c !== 'address'),
    }
  })
}

const PRIORIDAD: Record<EstadoFila, number> = { ERROR: 0, UNRESOLVED: 1, OK: 2 }

/** Los números de fila con los problemas primero; con `filtro`, solo los de ese estado. */
export function ordenar(filas: Fila[], filtro: EstadoFila | null = null): number[] {
  return filas
    .filter((f) => !filtro || f.estado === filtro)
    .sort((a, b) => PRIORIDAD[a.estado] - PRIORIDAD[b.estado] || a.id - b.id)
    .map((f) => f.id)
}

export function contar(filas: Fila[]): Record<EstadoFila, number> {
  const total = { ERROR: 0, UNRESOLVED: 0, OK: 0 }
  for (const f of filas) total[f.estado] += 1
  return total
}

/** Una ruta por vehículo y día; y el primer día de todas. */
export function rutasDe(filas: Fila[]): { rutas: number; primerDia: string | null } {
  const rutas = new Set<string>()
  const dias: string[] = []
  for (const { valores } of filas) {
    const dia = fechaIso(valores.date)
    if (dia) dias.push(dia)
    rutas.add(`${valores.plate.trim().toUpperCase()}|${dia ?? valores.date}`)
  }
  return { rutas: rutas.size, primerDia: dias.sort()[0] ?? null }
}
