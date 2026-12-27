const PUNTOS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'] as const

/** Rumbo en grados (0 = norte, sentido horario) como punto cardinal: 90 → "E". */
export function rumboCardinal(grados: number | null): string {
  if (grados === null || !Number.isFinite(grados)) return '—'
  const indice = Math.round((((grados % 360) + 360) % 360) / 45) % 8
  return PUNTOS[indice] ?? '—'
}

const NOMBRES: Record<string, string> = {
  N: 'Norte',
  NE: 'Noreste',
  E: 'Este',
  SE: 'Sureste',
  S: 'Sur',
  SO: 'Suroeste',
  O: 'Oeste',
  NO: 'Noroeste',
}

/** El mismo rumbo escrito entero: 90 → "Este". */
export function rumboEnPalabras(grados: number | null): string {
  return NOMBRES[rumboCardinal(grados)] ?? '—'
}
