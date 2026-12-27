import type { Ancla } from './seleccionStore'

export const ANCHO_TARJETA = 320
const ANCHO_MINIMO = 250
const MARGEN = 12
/** Aire entre el centro del círculo y la tarjeta. */
const SEPARACION = 22
/** Cuánto se puede alejar el vehículo antes de que la tarjeta lo siga. */
const HOLGURA = 150

export interface Lugar {
  left: number
  top: number
  bottom: number
  width: number
  alinear: 'inicio' | 'fin'
  /** Espacio sobre la tarjeta, para acercarla a la altura del vehículo; cede si no cabe. */
  hueco: number
}

const acotar = (valor: number, minimo: number, maximo: number) =>
  Math.max(minimo, Math.min(valor, maximo))

/** Si a algún lado del punto queda ancho para la tarjeta. */
export function cabeAlLado(x: number, ancho: number): boolean {
  return Math.max(ancho - x, x) - SEPARACION - MARGEN >= ANCHO_MINIMO
}

/**
 * Región del mapa donde va la tarjeta: a un lado del círculo si hay ancho y, si no, encima o
 * debajo. Nunca sale del mapa ni tapa el círculo.
 */
export function colocarTarjeta({ x, y, ancho, alto }: Omit<Ancla, 'id' | 'version'>): Lugar {
  const derecha = ancho - x - SEPARACION - MARGEN
  const izquierda = x - SEPARACION - MARGEN
  if (cabeAlLado(x, ancho)) {
    const aLaDerecha = derecha >= ANCHO_TARJETA || derecha >= izquierda
    const width = Math.min(ANCHO_TARJETA, aLaDerecha ? derecha : izquierda)
    const left = aLaDerecha ? x + SEPARACION : x - SEPARACION - width
    return {
      left: acotar(left, MARGEN, ancho - width - MARGEN),
      top: MARGEN,
      bottom: MARGEN,
      width,
      alinear: 'inicio',
      hueco: acotar(y - 60 - MARGEN, 0, alto),
    }
  }
  const width = Math.min(ANCHO_TARJETA, ancho - 2 * MARGEN)
  const left = acotar(x - width / 2, MARGEN, ancho - width - MARGEN)
  const debajo = alto - y >= y
  return {
    left,
    top: debajo ? Math.max(MARGEN, y + SEPARACION) : MARGEN,
    bottom: debajo ? MARGEN : Math.max(MARGEN, alto - y + SEPARACION),
    width,
    alinear: debajo ? 'inicio' : 'fin',
    hueco: 0,
  }
}

function tapado(lugar: Lugar, { x, y, alto }: Ancla): boolean {
  return (
    x > lugar.left - MARGEN &&
    x < lugar.left + lugar.width + MARGEN &&
    y > lugar.top - MARGEN &&
    y < alto - lugar.bottom + MARGEN
  )
}

/**
 * La tarjeta no persigue cada lectura del vehículo (no se podría leer ni pulsar): se recoloca si
 * cambia el mapa o el vehículo elegido, si el círculo quedaría tapado o si se alejó mucho.
 */
export function hayQueRecolocar(anterior: Ancla | null, nueva: Ancla | null): boolean {
  if (!anterior || !nueva) return anterior !== nueva
  return (
    anterior.id !== nueva.id ||
    anterior.version !== nueva.version ||
    anterior.ancho !== nueva.ancho ||
    anterior.alto !== nueva.alto ||
    Math.hypot(nueva.x - anterior.x, nueva.y - anterior.y) > HOLGURA ||
    tapado(colocarTarjeta(anterior), nueva)
  )
}

/** A qué punto de la pantalla llevar el vehículo para que la tarjeta quepa a su lado. */
export function puntoDeEnfoque(ancho: number, alto: number, estrecha: boolean) {
  // En el celular la hoja cubre la parte baja: el vehículo se queda arriba.
  if (estrecha) return { x: ancho / 2, y: Math.min(alto / 2, 110) }
  return { x: Math.max(40, (ancho - ANCHO_TARJETA - SEPARACION) / 2), y: alto / 2 }
}

export interface PuntoEnPantalla {
  id: string
  x: number
  y: number
}

/** Desde este acercamiento se escriben las placas junto a los círculos. */
export const ZOOM_CON_PLACAS = 14
const MAXIMO_DE_PLACAS = 80
/** Hueco que ocupa una placa escrita. */
const ANCHO_PLACA = 92
const ALTO_PLACA = 26

/** Qué placas escribir: las de los vehículos a la vista que no se montan unas sobre otras. */
export function elegirEtiquetas(
  puntos: readonly PuntoEnPantalla[],
  ancho: number,
  alto: number,
): Set<string> {
  const puestas: PuntoEnPantalla[] = []
  for (const p of puntos) {
    if (puestas.length >= MAXIMO_DE_PLACAS) break
    if (p.x < 0 || p.y < 0 || p.x > ancho || p.y > alto) continue
    const choca = puestas.some(
      (q) => Math.abs(q.x - p.x) < ANCHO_PLACA && Math.abs(q.y - p.y) < ALTO_PLACA,
    )
    if (!choca) puestas.push(p)
  }
  return new Set(puestas.map((p) => p.id))
}
