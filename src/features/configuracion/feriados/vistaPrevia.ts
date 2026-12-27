/* Lo que muestra la vista previa: estado de cada fila, resumen y avisos. Sin red ni React. */
import { enumerar } from '../../../shared/picoYPlaca'
import type { FilaCarga } from './analizarCarga'
import type { Feriado } from './feriadosApi'

export type Estado = 'nuevo' | 'existe' | 'sin-comprobar' | 'error'

export interface FilaPrevia extends FilaCarga {
  estado: Estado
  /** El feriado que ya está en esa fecha. */
  actual?: Feriado | undefined
}

export const anioDe = (fecha: string) => Number(fecha.slice(0, 4))

export const aniosDe = (filas: FilaCarga[]): number[] =>
  [...new Set(filas.filter((f) => f.fechaValida).map((f) => anioDe(f.fecha)))].toSorted()

/**
 * @param existentes feriados de los años consultados.
 * @param sinDatos años cuya consulta no dio respuesta: de sus fechas no se sabe si existen.
 * @param rechazos mensajes del servidor por número de fila.
 */
export function previsualizar(
  filas: FilaCarga[],
  existentes: Feriado[],
  sinDatos: ReadonlySet<number>,
  rechazos: Readonly<Record<number, string>>,
): FilaPrevia[] {
  const porFecha = new Map(existentes.map((f) => [f.date, f]))
  return filas.map((fila) => {
    const actual = fila.fechaValida ? porFecha.get(fila.fecha) : undefined
    const error = fila.error ?? rechazos[fila.numero] ?? null
    let estado: Estado = 'nuevo'
    if (error) estado = 'error'
    else if (actual) estado = 'existe'
    else if (sinDatos.has(anioDe(fila.fecha))) estado = 'sin-comprobar'
    return { ...fila, error, estado, actual }
  })
}

/** `11 nuevos, 2 ya existen, 1 con error`. */
export function resumen(filas: FilaPrevia[]): string {
  const contar = (estado: Estado) => filas.filter((f) => f.estado === estado).length
  const partes = [
    [contar('nuevo'), 'nuevo', 'nuevos'],
    [contar('existe'), 'ya existe', 'ya existen'],
    [contar('sin-comprobar'), 'sin comprobar', 'sin comprobar'],
    [contar('error'), 'con error', 'con error'],
  ] as const
  return partes
    .filter(([n]) => n > 0)
    .map(([n, uno, varios]) => `${n} ${n === 1 ? uno : varios}`)
    .join(', ')
}

/** Aviso, sin bloquear, si las fechas abarcan varios años o no son del año elegido en pantalla. */
export function avisoDeAnios(anios: number[], seleccionado: number): string | null {
  if (anios.length > 1) return `Hay fechas de ${anios.length} años: ${enumerar(anios)}.`
  const [unico] = anios
  return unico === undefined || unico === seleccionado
    ? null
    : `Las fechas son de ${unico}, no del año seleccionado (${seleccionado}).`
}

/** El año con más filas: el que conviene mostrar tras cargar. */
export function anioPrincipal(filas: FilaCarga[]): number {
  const cuenta = new Map<number, number>()
  for (const f of filas) {
    cuenta.set(anioDe(f.fecha), (cuenta.get(anioDe(f.fecha)) ?? 0) + 1)
  }
  return [...cuenta].toSorted((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 0
}
