/** Quita espacios y guiones. */
export function normalizarCedula(valor: string): string {
  return valor.replace(/[\s-]/g, '')
}

/** Cédula ecuatoriana: provincia 01-24 o 30, tercer dígito < 6 y verificador módulo 10. */
export function validarCedula(valor: string): string | null {
  const cedula = normalizarCedula(valor)
  if (cedula === '') return 'La cédula es obligatoria'
  const mensaje = 'Cédula inválida: 10 dígitos con verificador ecuatoriano'
  if (!/^\d{10}$/.test(cedula)) return mensaje
  const provincia = Number(cedula.slice(0, 2))
  if (!((provincia >= 1 && provincia <= 24) || provincia === 30)) return mensaje
  if (Number(cedula.charAt(2)) >= 6) return mensaje
  const coeficientes = [2, 1, 2, 1, 2, 1, 2, 1, 2]
  const suma = coeficientes.reduce((acc, c, i) => {
    const producto = c * Number(cedula.charAt(i))
    return acc + (producto > 9 ? producto - 9 : producto)
  }, 0)
  const verificador = (10 - (suma % 10)) % 10
  return verificador === Number(cedula.charAt(9)) ? null : mensaje
}
