/** Política de contraseña del backend: 12 a 72 caracteres con mayúscula, minúscula y dígito. */
export function validarClaveNueva(valor: string): string | null {
  if (valor === '') return 'La contraseña nueva es obligatoria'
  if (valor.length < 12 || valor.length > 72)
    return 'La contraseña debe tener entre 12 y 72 caracteres'
  if (!/[A-Z]/.test(valor)) return 'La contraseña debe incluir una mayúscula'
  if (!/[a-z]/.test(valor)) return 'La contraseña debe incluir una minúscula'
  if (!/\d/.test(valor)) return 'La contraseña debe incluir un dígito'
  return null
}
