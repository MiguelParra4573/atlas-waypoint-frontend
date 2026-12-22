/** Nombre de 1 a 120 caracteres que no sea solo espacios. */
export function validarNombre(valor: string, etiqueta = 'El nombre'): string | null {
  const nombre = valor.trim()
  if (nombre === '') return `${etiqueta} es obligatorio`
  return nombre.length > 120 ? `${etiqueta} admite hasta 120 caracteres` : null
}

/** Texto obligatorio con un máximo de caracteres. */
export function validarTexto(valor: string, etiqueta: string, maximo: number): string | null {
  const texto = valor.trim()
  if (texto === '') return `${etiqueta} es obligatorio`
  return texto.length > maximo ? `${etiqueta} admite hasta ${maximo} caracteres` : null
}

/** Código de rol: mayúsculas, números y guion bajo, de 2 a 20 caracteres. */
export function validarCodigoRol(valor: string): string | null {
  const codigo = valor.trim().toUpperCase()
  if (codigo === '') return 'El código es obligatorio'
  return /^[A-Z0-9_]{2,20}$/.test(codigo)
    ? null
    : 'Código inválido: 2 a 20 caracteres entre A-Z, 0-9 y _'
}

/** Licencia de conducir: letras mayúsculas y números, de 1 a 20 caracteres. */
export function validarLicencia(valor: string): string | null {
  const licencia = valor.trim().toUpperCase()
  if (licencia === '') return 'La licencia es obligatoria'
  return /^[A-Z0-9]{1,20}$/.test(licencia) ? null : 'Licencia inválida: hasta 20 letras o números'
}
