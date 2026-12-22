/** Letra inicial de la placa = provincia de matriculación (ficha T02). */
export const PROVINCIAS_PLACA = 'ABUCXHOEWGILRMVNSPKQTZYJ'

const FORMATO_PLACA = /^[A-Z]{3}-\d{3,4}$/

/** Quita espacios de los extremos y pasa a mayúsculas. */
export function normalizarPlaca(valor: string): string {
  return valor.trim().toUpperCase()
}

/** `null` si la placa es válida; si no, el mensaje en español. Normaliza antes de validar. */
export function validarPlaca(valor: string): string | null {
  const placa = normalizarPlaca(valor)
  if (placa === '') return 'La placa es obligatoria'
  const valida = FORMATO_PLACA.test(placa) && PROVINCIAS_PLACA.includes(placa.charAt(0))
  return valida ? null : 'Placa inválida: formato ABC-1234 y letra de provincia'
}
