const PUNTOS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'] as const

/** Rumbo en grados (0 = norte, sentido horario) como punto cardinal: 90 → "E". */
export function rumboCardinal(grados: number | null): string {
  if (grados === null || !Number.isFinite(grados)) return '—'
  const indice = Math.round((((grados % 360) + 360) % 360) / 45) % 8
  return PUNTOS[indice] ?? '—'
}
