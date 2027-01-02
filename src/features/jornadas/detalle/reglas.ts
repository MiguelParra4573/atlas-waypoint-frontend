/* Lo que se decide sobre una ruta sin tocar la pantalla ni la red. */
import type { DatosDeProblemas } from '../problemas'
import type { EstadoJornada, Jornada, Parada } from '../types'

export interface Acciones {
  /** Reordenar, agregar y quitar paquetes, y reintentar el trazo. */
  editar: boolean
  confirmar: boolean
  reabrir: boolean
  cancelar: boolean
  cambiarVehiculo: boolean
}

export function accionesDe(estado: EstadoJornada, puedeGestionar: boolean): Acciones {
  const borrador = puedeGestionar && estado === 'DRAFT'
  const abierta = puedeGestionar && (estado === 'DRAFT' || estado === 'CONFIRMED')
  return {
    editar: borrador,
    confirmar: borrador,
    reabrir: puedeGestionar && estado === 'CONFIRMED',
    cancelar: abierta,
    cambiarVehiculo: abierta,
  }
}

export const datosDeProblemas = (j: Jornada): DatosDeProblemas => ({
  issues: j.issues,
  vehicle: j.vehicle,
  totalKg: j.totalKg,
  routeStatus: j.route.status,
  overtimeMinutes: j.route.overtimeMinutes,
})

/** Pasarse de hora avisa; lo demás no deja confirmar. */
export const impideConfirmar = (codigo: string) => codigo !== 'OVERTIME'

/** Llegar después de que cierre la franja del paquete. */
export const llegaTarde = (llegada: string | null | undefined, finDeFranja: string) =>
  llegada != null && Date.parse(llegada) > Date.parse(finDeFranja)

export const totalDePaquetes = (paradas: Parada[]) =>
  paradas.reduce((total, p) => total + p.packages.length, 0)
