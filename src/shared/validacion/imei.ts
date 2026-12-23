/** Quita espacios y guiones. */
export function normalizarImei(valor: string): string {
  return valor.replace(/[\s-]/g, '')
}

/** IMEI: 15 dígitos con suma de Luhn múltiplo de 10. */
export function validarImei(valor: string): string | null {
  const imei = normalizarImei(valor)
  if (imei === '') return 'El IMEI es obligatorio'
  const mensaje = 'IMEI inválido: 15 dígitos con dígito de control'
  if (!/^\d{15}$/.test(imei)) return mensaje
  let suma = 0
  for (let i = 0; i < 15; i++) {
    let digito = Number(imei.charAt(14 - i))
    if (i % 2 === 1) {
      digito *= 2
      if (digito > 9) digito -= 9
    }
    suma += digito
  }
  return suma % 10 === 0 ? null : mensaje
}

/** IMEI de 15 dígitos con dígito de control de Luhn, para celulares que no traen uno propio. */
export function generarImei(aleatorio: () => number = Math.random): string {
  let base = ''
  for (let i = 0; i < 14; i++) base += Math.floor(aleatorio() * 10) % 10
  let suma = 0
  for (let i = 0; i < 14; i++) {
    let digito = Number(base.charAt(13 - i))
    if (i % 2 === 0) {
      digito *= 2
      if (digito > 9) digito -= 9
    }
    suma += digito
  }
  return base + ((10 - (suma % 10)) % 10)
}
