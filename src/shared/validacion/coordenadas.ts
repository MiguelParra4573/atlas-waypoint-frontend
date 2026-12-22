export const LAT_MIN = -5.02
export const LAT_MAX = 1.46
export const LON_MIN = -81.1
export const LON_MAX = -75.18

/** Número escrito por una persona: acepta coma decimal; `null` si no es un número finito. */
export function leerNumero(texto: string): number | null {
  const t = texto.trim().replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

export function validarLatitud(valor: string): string | null {
  if (valor.trim() === '') return 'La latitud es obligatoria'
  const n = leerNumero(valor)
  if (n === null || n < LAT_MIN || n > LAT_MAX) {
    return `Latitud fuera de Ecuador: entre ${LAT_MIN} y ${LAT_MAX}`
  }
  return null
}

export function validarLongitud(valor: string): string | null {
  if (valor.trim() === '') return 'La longitud es obligatoria'
  const n = leerNumero(valor)
  if (n === null || n < LON_MIN || n > LON_MAX) {
    return `Longitud fuera de Ecuador: entre ${LON_MIN} y ${LON_MAX}`
  }
  return null
}

export function estaEnEcuador(lat: number, lon: number): boolean {
  return lat >= LAT_MIN && lat <= LAT_MAX && lon >= LON_MIN && lon <= LON_MAX
}
