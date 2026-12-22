/** Ventana de tiempo: ambos extremos obligatorios y el fin estrictamente posterior al inicio. */
export function validarVentana(inicio: string, fin: string): string | null {
  if (inicio === '' || fin === '') return null
  const a = new Date(inicio).getTime()
  const b = new Date(fin).getTime()
  if (Number.isNaN(a) || Number.isNaN(b)) return 'Fecha inválida'
  return b > a ? null : 'El fin debe ser posterior al inicio'
}

/** Hora del día `HH:mm` de 24 horas. */
export function validarHora(valor: string, etiqueta: string): string | null {
  if (valor.trim() === '') return `${etiqueta} es obligatoria`
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(valor) ? null : `${etiqueta} debe tener formato HH:mm`
}

/** Rango horario dentro de un mismo día: el fin estrictamente posterior al inicio (HH:mm ordena como texto). */
export function validarRangoHorario(inicio: string, fin: string): string | null {
  if (validarHora(inicio, 'x') !== null || validarHora(fin, 'x') !== null) return null
  return fin > inicio ? null : 'La hora de fin debe ser posterior a la de inicio'
}

/** Fecha `YYYY-MM-DD` real del calendario. */
export function validarFechaIso(valor: string, etiqueta = 'La fecha'): string | null {
  if (valor.trim() === '') return `${etiqueta} es obligatoria`
  const f = new Date(`${valor}T00:00:00Z`)
  return /^\d{4}-\d{2}-\d{2}$/.test(valor) &&
    !Number.isNaN(f.getTime()) &&
    f.toISOString().startsWith(valor)
    ? null
    : `${etiqueta} debe tener formato AAAA-MM-DD`
}
