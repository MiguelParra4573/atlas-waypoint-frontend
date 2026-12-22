import { leerNumero } from './coordenadas'

function entero(valor: string, etiqueta: string, min: number, max: number): string | null {
  const n = leerNumero(valor)
  return n !== null && Number.isInteger(n) && n >= min && n <= max
    ? null
    : `${etiqueta} debe ser un entero entre ${min} y ${max}`
}

/** Lecturas consecutivas sobre el límite para alertar exceso de velocidad: entero 1..20. */
export const validarLecturasDeExceso = (valor: string) =>
  entero(valor, 'Las lecturas de exceso', 1, 20)

/** Límite global de velocidad de la regla: entero 5..200 km/h. */
export const validarLimiteGlobal = (valor: string) => entero(valor, 'El límite global', 5, 200)

/** Parada mínima para considerarla prolongada: entero 30..7200 s. */
export const validarParadaMinima = (valor: string) => entero(valor, 'La parada mínima', 30, 7200)

/** Tiempo sin señal para alertar: entero 15..3600 s. */
export const validarSinSenal = (valor: string) => entero(valor, 'El tiempo sin señal', 15, 3600)
