/**
 * Última defensa: lo que llega del servidor se muestra solo si lo puede leer una persona. Los
 * textos se corrigen en el backend. Esto cubre lo que se escape y las respuestas sin `detail`.
 */

export const MENSAJE_SIN_CONEXION =
  'No pudimos conectar. Revisa tu conexión a internet e inténtalo de nuevo.'

const TECNICO = [
  // UUID
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
  // Clases de excepción, paquetes y trazas
  /Exception\b|\b(java|org|com|io)\.[a-z]+\.|\n\s+at /,
  // Tablas y restricciones de la base
  /\b(uk|fk|ck|pk|idx)_[a-z]+|\bSQL\b|duplicate key|violates/i,
  // Valores internos (IN_TRANSIT, NO_SIGNAL) e instantes en bruto
  /\b(IN_TRANSIT|NOT_DELIVERED|NO_SIGNAL|LONG_STOP|GEOFENCE_EXIT|DELIVERY_DELAYED|PICO_Y_PLACA|DECOMMISSIONED)\b/,
  /\d{4}-\d{2}-\d{2}T\d{2}|\bnull\b|\bundefined\b/,
  // Textos en inglés del servidor o del navegador
  /\b(failed to|not supported|bad request|internal server error|must not|must be)\b/i,
]

export function esTextoTecnico(texto: string): boolean {
  return TECNICO.some((patron) => patron.test(texto))
}

export function mensajePorEstado(estado: number): string {
  if (estado >= 500) return 'Algo falló de nuestro lado. Inténtalo de nuevo en unos minutos.'
  switch (estado) {
    case 401:
      return 'Tu sesión no es válida o venció. Inicia sesión de nuevo.'
    case 403:
      return 'No tienes permiso para esta acción.'
    case 404:
      return 'No encontramos lo que buscas. Puede que ya no exista.'
    case 409:
      return 'No se pudo guardar porque los datos cambiaron. Actualiza la página e inténtalo de nuevo.'
    case 429:
      return 'Demasiados intentos. Espera un momento.'
    default:
      return 'No pudimos procesar la solicitud. Revisa los datos e inténtalo de nuevo.'
  }
}

/** `texto` si la persona lo puede leer; si no, el genérico del estado. */
export function mensajeSeguro(texto: unknown, estado: number): string {
  return typeof texto === 'string' && texto.trim() !== '' && !esTextoTecnico(texto)
    ? texto
    : mensajePorEstado(estado)
}
