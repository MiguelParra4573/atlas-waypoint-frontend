const FORMATO_CORREO = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/

export function validarCorreo(valor: string): string | null {
  const correo = valor.trim()
  if (correo === '') return 'El correo es obligatorio'
  if (correo.length > 254 || !FORMATO_CORREO.test(correo)) {
    return 'Correo inválido: use nombre@dominio.com'
  }
  return null
}
