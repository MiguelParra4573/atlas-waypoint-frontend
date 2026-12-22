/** Estado y reglas del editor de polígonos de una geocerca, sin nada de React ni de Leaflet. */

export interface Vertice {
  lat: number
  lon: number
}

export interface EstadoEditor {
  /** En el orden en que se dibujaron: ese es el orden que recibe el backend. */
  vertices: Vertice[]
  /** Con el polígono cerrado ya no se agregan vértices nuevos; sí se mueven o se quitan. */
  cerrado: boolean
}

export type AccionEditor =
  | { tipo: 'agregar'; vertice: Vertice }
  | { tipo: 'mover'; indice: number; vertice: Vertice }
  | { tipo: 'eliminar'; indice: number }
  | { tipo: 'deshacer' }
  | { tipo: 'cerrar' }
  | { tipo: 'cargar'; vertices: readonly Vertice[] }
  | { tipo: 'vaciar' }

/** Mínimo que acepta el backend (`Polygon`). */
export const MIN_VERTICES = 3

export const ESTADO_INICIAL_EDITOR: EstadoEditor = { vertices: [], cerrado: false }

function cerradoSi(estado: boolean, vertices: readonly Vertice[]): boolean {
  return estado && vertices.length >= MIN_VERTICES
}

/** El backend descarta el último vértice si repite el primero; el editor hace lo mismo al cargar. */
function sinCierreRepetido(vertices: readonly Vertice[]): Vertice[] {
  const primero = vertices[0]
  const ultimo = vertices.at(-1)
  const repetido =
    vertices.length > 1 && primero?.lat === ultimo?.lat && primero?.lon === ultimo?.lon
  return repetido ? vertices.slice(0, -1) : [...vertices]
}

export function reducirEditor(estado: EstadoEditor, accion: AccionEditor): EstadoEditor {
  switch (accion.tipo) {
    case 'agregar':
      return estado.cerrado ? estado : { ...estado, vertices: [...estado.vertices, accion.vertice] }
    case 'mover':
      return accion.indice in estado.vertices
        ? {
            ...estado,
            vertices: estado.vertices.map((v, i) => (i === accion.indice ? accion.vertice : v)),
          }
        : estado
    case 'eliminar': {
      if (!(accion.indice in estado.vertices)) return estado
      const vertices = estado.vertices.filter((_, i) => i !== accion.indice)
      return { vertices, cerrado: cerradoSi(estado.cerrado, vertices) }
    }
    case 'deshacer': {
      if (estado.vertices.length === 0) return estado
      const vertices = estado.vertices.slice(0, -1)
      return { vertices, cerrado: cerradoSi(estado.cerrado, vertices) }
    }
    case 'cerrar':
      return estado.vertices.length >= MIN_VERTICES ? { ...estado, cerrado: true } : estado
    case 'cargar': {
      const vertices = sinCierreRepetido(accion.vertices)
      return { vertices, cerrado: vertices.length >= MIN_VERTICES }
    }
    case 'vaciar':
      return ESTADO_INICIAL_EDITOR
  }
}

/** Mensaje de lo que impide guardar el polígono, o `null` si está listo. */
export function validarPoligono(estado: EstadoEditor): string | null {
  if (estado.vertices.length < MIN_VERTICES) {
    return `Un polígono necesita al menos ${MIN_VERTICES} vértices (hay ${estado.vertices.length}).`
  }
  return estado.cerrado ? null : 'Cierra el polígono antes de guardarlo.'
}
