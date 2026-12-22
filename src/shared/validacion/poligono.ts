import { estaEnEcuador } from './coordenadas'

interface Punto {
  lat: number
  lon: number
}

function orientacion(a: Punto, b: Punto, c: Punto): number {
  const v = (b.lon - a.lon) * (c.lat - a.lat) - (b.lat - a.lat) * (c.lon - a.lon)
  return Math.sign(v)
}

function dentroDelSegmento(a: Punto, b: Punto, p: Punto): boolean {
  return (
    p.lon >= Math.min(a.lon, b.lon) &&
    p.lon <= Math.max(a.lon, b.lon) &&
    p.lat >= Math.min(a.lat, b.lat) &&
    p.lat <= Math.max(a.lat, b.lat)
  )
}

/** Los segmentos ab y cd se tocan o se cruzan. */
function seCruzan(a: Punto, b: Punto, c: Punto, d: Punto): boolean {
  const o1 = orientacion(a, b, c)
  const o2 = orientacion(a, b, d)
  const o3 = orientacion(c, d, a)
  const o4 = orientacion(c, d, b)
  if (o1 !== o2 && o3 !== o4) return true
  return (
    (o1 === 0 && dentroDelSegmento(a, b, c)) ||
    (o2 === 0 && dentroDelSegmento(a, b, d)) ||
    (o3 === 0 && dentroDelSegmento(c, d, a)) ||
    (o4 === 0 && dentroDelSegmento(c, d, b))
  )
}

/** `true` si alguna arista no adyacente cruza a otra del polígono cerrado. */
export function tieneAutoInterseccion(vertices: readonly Punto[]): boolean {
  const n = vertices.length
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const adyacentes = j === i + 1 || (i === 0 && j === n - 1)
      if (adyacentes) continue
      const a = vertices[i]
      const b = vertices[(i + 1) % n]
      const c = vertices[j]
      const d = vertices[(j + 1) % n]
      if (a && b && c && d && seCruzan(a, b, c, d)) return true
    }
  }
  return false
}

/** Al menos 3 vértices, todos en Ecuador y sin aristas que se crucen. */
export function validarVertices(vertices: readonly Punto[]): string | null {
  if (vertices.length < 3) return 'El polígono necesita al menos 3 vértices'
  if (vertices.some((v) => !estaEnEcuador(v.lat, v.lon))) {
    return 'Todos los vértices deben estar dentro de Ecuador'
  }
  return tieneAutoInterseccion(vertices) ? 'El polígono no puede cruzarse consigo mismo' : null
}
