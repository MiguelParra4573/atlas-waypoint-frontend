import { apiFetch } from '../../../shared/api/http'
import { esApiError } from '../../../shared/api/problem'

export type ClaseDeLugar = 'INTERSECTION' | 'STREET' | 'ADDRESS' | 'POI' | 'NEIGHBORHOOD'

/** `PlaceResponse` del backend: un lugar de OpenStreetMap, con el recuadro que lo abarca. */
export interface Lugar {
  id: string
  name: string
  kind: ClaseDeLugar
  sector: string | null
  lat: number
  lon: number
  bounds: { minLat: number; minLon: number; maxLat: number; maxLon: number }
}

/** El backend responde 422 por debajo y por encima. */
export const LETRAS_MINIMAS = 3
export const LETRAS_MAXIMAS = 100

export async function buscarLugares(texto: string, signal: AbortSignal): Promise<Lugar[]> {
  const q = encodeURIComponent(texto.slice(0, LETRAS_MAXIMAS))
  const { items } = await apiFetch<{ items: Lugar[] }>(`/places?q=${q}&limit=10`, { signal })
  return items
}

export function mensajeDeFallo(error: unknown): string {
  if (!esApiError(error)) return 'No se pudo buscar. Revisa la conexión y reintenta.'
  if (error.status === 429) {
    const espera = error.retryAfterS ? `${error.retryAfterS} s` : 'un momento'
    return `Demasiadas búsquedas seguidas. Espera ${espera} y reintenta.`
  }
  return error.status === 422 ? error.message : 'No se pudo buscar. Reintenta en un momento.'
}

/** Los que señalan un punto concreto; un barrio o una calle entera no. */
export function esPuntual({ kind }: Lugar): boolean {
  return kind === 'INTERSECTION' || kind === 'ADDRESS' || kind === 'POI'
}
