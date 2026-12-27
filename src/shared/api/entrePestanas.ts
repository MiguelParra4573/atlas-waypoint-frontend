/**
 * Coordinación de la sesión entre las pestañas del mismo origen. La cookie de refresh es una sola
 * para todas y el backend la rota: dos peticiones a la vez con la misma cookie se leen como un robo
 * y revocan la sesión. Por eso hay un turno compartido, y un canal para avisar de entradas y
 * salidas. Por el canal no viaja ningún dato de la sesión: cada pestaña pide lo suyo al backend.
 */
const NOMBRE = 'atlas-waypoint:sesion'

type Aviso = 'cerrada' | 'iniciada'

/** La sesión se cerró mientras se esperaba la renovación: su resultado ya no vale. */
export class SesionCerrada extends Error {
  constructor() {
    super('La sesión se cerró.')
    this.name = 'SesionCerrada'
  }
}

let cierres = 0
/** Corta las esperas de turno cuando otra pestaña cierra la sesión. */
let esperas = new AbortController()
let canal: BroadcastChannel | null = null

function abrirCanal(): BroadcastChannel | null {
  if (!canal && typeof BroadcastChannel === 'function') canal = new BroadcastChannel(NOMBRE)
  return canal
}

/** Cuántas veces se ha cerrado la sesión desde que cargó la pestaña. */
export function cierresDeSesion(): number {
  return cierres
}

/** Esta pestaña está cerrando la sesión: lo pedido antes ya no cuenta, aquí ni en las demás. */
export function anunciarCierre(): void {
  cierres += 1
  abrirCanal()?.postMessage('cerrada' satisfies Aviso)
}

export function anunciarInicio(): void {
  abrirCanal()?.postMessage('iniciada' satisfies Aviso)
}

export function escucharOtrasPestanas(alCerrar: () => void, alIniciar: () => void): void {
  const abierto = abrirCanal()
  if (!abierto) return
  abierto.onmessage = ({ data }: MessageEvent<Aviso>) => {
    if (data === 'iniciada') return alIniciar()
    cierres += 1
    esperas.abort()
    esperas = new AbortController()
    alCerrar()
  }
}

/**
 * Ejecuta `tarea` cuando ninguna otra pestaña está escribiendo la cookie de sesión. El turno se
 * libera solo al terminar la tarea o al cerrarse la pestaña. `senal` abandona la espera, no una
 * tarea ya empezada.
 */
export function enTurno<T>(tarea: () => Promise<T>, senal?: AbortSignal): Promise<T> {
  // `navigator.locks` solo existe en contextos seguros: por http a una IP de la red no está.
  const turnos = (navigator as { locks?: LockManager }).locks
  if (!turnos) return tarea()
  return turnos.request(NOMBRE, senal ? { signal: senal } : {}, tarea) as Promise<T>
}

/**
 * Como {@link enTurno}, pero si la sesión se cierra antes de que `tarea` termine falla con
 * {@link SesionCerrada}: no llega a salir si aún esperaba, y su resultado se descarta si ya había
 * salido.
 */
export function enTurnoSiSigueAbierta<T>(tarea: () => Promise<T>): Promise<T> {
  const alPedir = cierres
  const exigirAbierta = () => {
    if (cierres !== alPedir) throw new SesionCerrada()
  }
  return enTurno(async () => {
    exigirAbierta()
    return tarea()
  }, esperas.signal).then(
    (resultado) => {
      exigirAbierta()
      return resultado
    },
    (error: unknown) => {
      exigirAbierta()
      throw error
    },
  )
}
