/**
 * Celular ecuatoriano: `09` y ocho dígitos. Se admite escribirlo con `+593`, espacios y guiones; a
 * la API viaja siempre como `09XXXXXXXX`.
 */
export function normalizarCelular(valor: string): string {
  return valor.replace(/[\s-]/g, '').replace(/^\+593/, '0')
}

export function validarCelular(valor: string): string | null {
  const celular = normalizarCelular(valor)
  if (celular === '') return 'El celular es obligatorio'
  return /^09\d{8}$/.test(celular)
    ? null
    : 'Celular inválido: 10 dígitos que empiezan por 09, o con +593'
}
