/* El orden en que se sube al vehículo. */
import type { Jornada, Parada } from '../types'

export const paradasEnCarga = (j: Jornada): Parada[] => {
  const porId = new Map(j.stops.map((p) => [p.id, p]))
  return j.loadOrder.flatMap((id) => porId.get(id) ?? [])
}

/** Con muchas paradas se resume: la lista de debajo las trae todas. */
const LETRAS_EN_LA_FRASE = 5

export function fraseDeCarga(letras: string[]): string {
  const [primera, ...resto] = letras
  const ultima = resto.pop()
  if (!primera) return ''
  if (!ultima) return `Carga la ${primera}.`
  if (resto.length === 0) return `Carga primero la ${primera} y al final la ${ultima}.`
  const medias = resto.map((l) => `la ${l}`)
  const enMedio =
    letras.length > LETRAS_EN_LA_FRASE
      ? `después la ${resto[0]}, la ${resto[1]}…`
      : `después ${medias.join(', ')}`
  return `Carga primero la ${primera}, ${enMedio} y al final la ${ultima}.`
}
