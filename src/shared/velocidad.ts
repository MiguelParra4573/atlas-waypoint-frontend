/** Semáforo de velocidad: dentro del límite, cerca de él o por encima. */
export type NivelDeVelocidad = 'ok' | 'wa' | 'er'

/** Desde qué parte del límite se avisa que está cerca. */
export const PARTE_CERCANA = 0.9

/**
 * La única regla de color de la velocidad. Compara la lectura sin redondear, como la alerta: rojo
 * y alerta de exceso usan el mismo límite. `null` si falta la velocidad o el límite.
 */
export function nivelDeVelocidad(
  velocidad: number | null,
  limite: number | null | undefined,
): NivelDeVelocidad | null {
  if (velocidad === null || limite === null || limite === undefined) return null
  if (velocidad > limite) return 'er'
  return velocidad > limite * PARTE_CERCANA ? 'wa' : 'ok'
}

/** Los km/h que se muestran: enteros, y nunca el límite mismo si lo supera por una fracción. */
export function kmhMostrados(velocidad: number, limite: number | null | undefined): number {
  const entero = Math.max(0, Math.round(velocidad))
  return nivelDeVelocidad(velocidad, limite) === 'er' ? Math.max(entero, limite! + 1) : entero
}
