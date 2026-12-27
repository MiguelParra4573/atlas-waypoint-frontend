/**
 * Coordinación de la sesión entre las pestañas del mismo origen. La cookie de refresh es una sola
 * para todas y el backend la rota: dos peticiones a la vez con la misma cookie se leen como un robo
 * y revocan la sesión.
 */
const NOMBRE = 'atlas-waypoint:sesion'

/**
 * Ejecuta `tarea` cuando ninguna otra pestaña está escribiendo la cookie de sesión. El turno se
 * libera solo al terminar la tarea o al cerrarse la pestaña.
 */
export function enTurno<T>(tarea: () => Promise<T>): Promise<T> {
  // `navigator.locks` solo existe en contextos seguros: por http a una IP de la red no está.
  const turnos = (navigator as { locks?: LockManager }).locks
  if (!turnos) return tarea()
  return turnos.request(NOMBRE, {}, tarea) as Promise<T>
}
