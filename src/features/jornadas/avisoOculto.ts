const CLAVE = 'atlas.aviso-de-planificacion'

export interface Pendientes {
  fechas: string[]
  borradores: number
  conProblemas: number
  sinRuta: number
  paquetes: number
}

const CIFRAS = ['borradores', 'conProblemas', 'sinRuta', 'paquetes'] as const

export function ocultarPorHoy(hoy: string, pendientes: Pendientes): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ dia: hoy, ...pendientes }))
  } catch {
    // Sin almacenamiento, queda oculto solo mientras la pantalla siga abierta.
  }
}

export function leerOculto(): (Pendientes & { dia: string }) | null {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Partial<
      Pendientes & { dia: string }
    > | null
    return Array.isArray(guardado?.fechas) ? (guardado as Pendientes & { dia: string }) : null
  } catch {
    return null
  }
}

/** Sigue oculto mientras sea el mismo día y no haya una fecha nueva ni más pendientes. */
export function sigueOculto(
  oculto: ReturnType<typeof leerOculto>,
  hoy: string,
  actuales: Pendientes,
): boolean {
  return (
    oculto?.dia === hoy &&
    actuales.fechas.every((f) => oculto.fechas.includes(f)) &&
    CIFRAS.every((c) => actuales[c] <= oculto[c])
  )
}
