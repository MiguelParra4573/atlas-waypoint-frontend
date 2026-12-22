/** Ventana de tiempo: ambos extremos obligatorios y el fin estrictamente posterior al inicio. */
export function validarVentana(inicio: string, fin: string): string | null {
  if (inicio === '' || fin === '') return null
  const a = new Date(inicio).getTime()
  const b = new Date(fin).getTime()
  if (Number.isNaN(a) || Number.isNaN(b)) return 'Fecha inválida'
  return b > a ? null : 'El fin debe ser posterior al inicio'
}
