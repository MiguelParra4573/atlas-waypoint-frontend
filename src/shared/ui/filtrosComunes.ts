/** Filtros que se repiten en varias pantallas y cómo se aplican a una lista cargada entera. */
import { compactar, palabrasDe } from './buscarEnLista'
import { entradaDe } from './catalogo'
import type { Filtro } from './filtros'

/**
 * Activo o inactivo. Con `porDefecto: 'activos'`, sin filtro se ven solo los activos y «Todos» es
 * una opción más; con `'todos'` es al revés.
 */
export function filtroDeActivos<P extends string>(
  param: P,
  { porDefecto, femenino = false }: { porDefecto: 'activos' | 'todos'; femenino?: boolean },
): Filtro<P> {
  const vocal = femenino ? 'a' : 'o'
  const plural = (codigo: string) =>
    `${entradaDe('usuario', codigo).etiqueta.slice(0, -1)}${vocal}s`
  const activos = { valor: 'activos', etiqueta: plural('ACTIVE') }
  const inactivos = { valor: 'inactivos', etiqueta: plural('INACTIVE') }
  const todos = `Tod${vocal}s`
  return porDefecto === 'activos'
    ? {
        tipo: 'opciones',
        param,
        etiqueta: 'Estado',
        sinFiltro: activos.etiqueta,
        opciones: [inactivos, { valor: 'todos', etiqueta: todos }],
      }
    : {
        tipo: 'opciones',
        param,
        etiqueta: 'Estado',
        sinFiltro: todos,
        opciones: [activos, inactivos],
      }
}

export function pasaActivo(
  activo: boolean,
  valor: string | null,
  porDefecto: 'activos' | 'todos',
): boolean {
  const elegido = valor ?? porDefecto
  return elegido === 'todos' || activo === (elegido === 'activos')
}

/** Cada palabra escrita está en alguno de los campos, sin mirar tildes, mayúsculas ni guiones. */
export function coincideTexto(
  consulta: string | null,
  ...campos: (string | null | undefined)[]
): boolean {
  const palabras = palabrasDe(consulta ?? '')
  if (palabras.length === 0) return true
  // El salto separa los campos: una palabra no debe coincidir a caballo entre dos.
  const texto = campos.map((c) => compactar(c ?? '')).join('\n')
  return palabras.every((p) => texto.includes(p))
}
