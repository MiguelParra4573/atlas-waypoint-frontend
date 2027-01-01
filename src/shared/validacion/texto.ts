import { LARGO_MAXIMO } from './entrada'

/** Nombre con al menos una letra o número y un máximo de caracteres (120 si no se indica). */
export function validarNombre(
  valor: string,
  etiqueta = 'El nombre',
  maximo: number = LARGO_MAXIMO.nombre,
): string | null {
  const error = validarTexto(valor, etiqueta, maximo)
  if (error) return error
  return /[\p{L}\p{N}]/u.test(valor) ? null : `${etiqueta} debe incluir alguna letra o número`
}

/**
 * Nombre de una persona: letras, espacio, punto, guion y apóstrofo, con al menos una letra. La API
 * aplica la misma regla (ficha T02).
 */
export function validarNombrePersona(valor: string, etiqueta = 'El nombre'): string | null {
  const error = validarTexto(valor, etiqueta, LARGO_MAXIMO.nombre)
  if (error) return error
  const nombre = valor.trim()
  return /^[\p{L}\p{M} .'’-]+$/u.test(nombre) && /\p{L}/u.test(nombre)
    ? null
    : `${etiqueta} admite solo letras, espacios, punto, guion y apóstrofo`
}

/** Nombre de un rol: hasta 60 caracteres y al menos una letra, como exige la API. */
export function validarNombreRol(valor: string): string | null {
  const error = validarTexto(valor, 'El nombre', LARGO_MAXIMO.nombreRol)
  if (error) return error
  return /\p{L}/u.test(valor) ? null : 'El nombre debe incluir alguna letra'
}

/** Texto obligatorio con un máximo de caracteres. */
export function validarTexto(valor: string, etiqueta: string, maximo: number): string | null {
  const texto = valor.trim()
  if (texto === '') return `${etiqueta} es obligatorio`
  return texto.length > maximo ? `${etiqueta} admite hasta ${maximo} caracteres` : null
}

/** Código de un catálogo: mayúsculas, números y guion bajo, de 2 a 20 caracteres. */
export function validarCodigo(valor: string): string | null {
  const codigo = valor.trim().toUpperCase()
  if (codigo === '') return 'El código es obligatorio'
  return /^[A-Z0-9_]{2,20}$/.test(codigo)
    ? null
    : 'Código inválido: 2 a 20 caracteres entre A-Z, 0-9 y _'
}

/** Código de rol: como el de un catálogo, pero empieza por letra. */
export function validarCodigoRol(valor: string): string | null {
  const error = validarCodigo(valor)
  if (error) return error
  return /^[a-z]/i.test(valor.trim()) ? null : 'Código inválido: debe empezar por una letra'
}

/** Licencia de conducir: letras mayúsculas y números, de 1 a 20 caracteres. */
export function validarLicencia(valor: string): string | null {
  const licencia = valor.trim().toUpperCase()
  if (licencia === '') return 'La licencia es obligatoria'
  return /^[A-Z0-9]{1,20}$/.test(licencia) ? null : 'Licencia inválida: hasta 20 letras o números'
}
