import {
  erroresDeFormulario,
  type ErroresDeFormulario,
} from '../../../shared/api/erroresDeFormulario'
import type { FranjaPico } from '../../../shared/picoYPlaca'

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/

const completa = (f: FranjaPico) => HORA.test(f.start) && HORA.test(f.end) && f.start < f.end

/** El problema de la franja `i`: incompleta, al revés o montada sobre otra. */
export function errorDeFranja(franjas: readonly FranjaPico[], i: number): string | null {
  const franja = franjas[i]
  if (!franja) return null
  if (!HORA.test(franja.start) || !HORA.test(franja.end))
    return 'Indica la hora de inicio y la de fin'
  if (franja.end <= franja.start) return 'El fin debe ser posterior al inicio'
  // Tocarse (una acaba donde empieza la otra) no es solaparse.
  const otra = franjas.findIndex(
    (o, j) => j !== i && completa(o) && franja.start < o.end && o.start < franja.end,
  )
  return otra === -1 ? null : `Se solapa con la franja ${otra + 1}`
}

const CAMPOS = [
  'enabled',
  'severity',
  'geofenceId',
  'timeRanges',
  'digitsByDay',
  'excludedVehicleTypes',
]

/**
 * Errores del backend por apartado del formulario. La validación del cuerpo nombra el detalle
 * (`timeRanges[0].start`): se agrupa en su apartado, y lo desconocido pasa al mensaje general.
 */
export function erroresDePicoYPlaca(error: unknown): ErroresDeFormulario {
  const { campos, general } = erroresDeFormulario(error)
  const porApartado: Record<string, string> = {}
  const sueltos: string[] = []
  for (const [clave, mensaje] of Object.entries(campos)) {
    const apartado = clave.split(/[.[]/)[0] ?? clave
    if (CAMPOS.includes(apartado)) porApartado[apartado] ??= mensaje
    else sueltos.push(mensaje)
  }
  return { campos: porApartado, general: general ?? (sueltos.join('. ') || null) }
}
