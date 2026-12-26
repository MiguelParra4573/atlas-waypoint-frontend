/**
 * Iniciales para el avatar: la primera letra del primer y del segundo término, en mayúscula. Con un
 * solo término, una letra. Sin letras devuelve vacío y el avatar muestra un icono neutro.
 */
export function iniciales(nombre: string): string {
  return (
    nombre
      // Una tilde descompuesta (letra y acento por separado) se junta con su letra.
      .normalize('NFC')
      .split(/\s+/)
      .flatMap((termino) => /\p{L}\p{M}*/u.exec(termino)?.[0] ?? [])
      .slice(0, 2)
      .join('')
      .toLocaleUpperCase('es')
  )
}
