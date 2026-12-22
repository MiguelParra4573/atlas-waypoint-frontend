import { leerNumero } from './coordenadas'

function enRango(valor: string, etiqueta: string, min: number, max: number): string | null {
  const n = leerNumero(valor)
  const mensaje = `${etiqueta} debe ser un entero entre ${min} y ${max}`
  return n !== null && Number.isInteger(n) && n >= min && n <= max ? null : mensaje
}

/** Límite de velocidad en km/h: entero 5..200. */
export function validarVelocidad(valor: string): string | null {
  return enRango(valor, 'La velocidad', 5, 200)
}

/** Radio de llegada en metros: entero 10..5000. */
export function validarRadio(valor: string): string | null {
  return enRango(valor, 'El radio', 10, 5000)
}

/** Capacidad del vehículo en kg: entero 1..100000. */
export function validarCapacidad(valor: string): string | null {
  return enRango(valor, 'La capacidad', 1, 100000)
}

/** Carga de una entrega en kg: número mayor que cero. */
export function validarCarga(valor: string): string | null {
  if (valor.trim() === '') return 'La carga es obligatoria'
  const n = leerNumero(valor)
  return n !== null && n > 0 ? null : 'La carga debe ser un número mayor que cero'
}
