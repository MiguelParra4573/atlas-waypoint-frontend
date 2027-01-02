/* Lo que se decide sobre una ruta sin tocar la pantalla ni la red. */
import { problemasDe } from '../problemas'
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

/** Los mismos problemas que dice la lista, sacados de la jornada completa. */
export const problemasDeLaJornada = (j: Jornada) =>
  problemasDe({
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

/** 0 es A, 25 es Z y 26 es AA, como en el servidor. */
export function letraDe(posicion: number): string {
  const ultima = String.fromCharCode(65 + (posicion % 26))
  return posicion < 26 ? ultima : letraDe(Math.floor(posicion / 26) - 1) + ultima
}

export const mismoOrden = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i])

/** La lista con `id` en la posición `destino`, sin salirse de ella. */
export function moverA(ids: string[], id: string, destino: number): string[] {
  const resto = ids.filter((otro) => otro !== id)
  resto.splice(Math.max(0, destino), 0, id)
  return resto
}

/** Dónde caería lo que se arrastra a la altura `y`, según los puntos medios de las demás filas. */
export const destinoDeArrastre = (medios: number[], y: number) =>
  medios.filter((medio) => medio < y).length

/**
 * Las paradas en el orden pedido y con las letras que les tocarían. Si el orden no habla de las
 * mismas paradas, manda el del servidor.
 */
export function enOrden(paradas: Parada[], ids: string[] | null): Parada[] {
  if (!ids || ids.length !== paradas.length) return paradas
  const porId = new Map(paradas.map((p) => [p.id, p]))
  const ordenadas = ids.flatMap((id) => porId.get(id) ?? [])
  if (ordenadas.length !== paradas.length) return paradas
  // Copias: las originales siguen en la caché con sus letras.
  return ordenadas.map((p, i) => Object.assign({}, p, { letter: letraDe(i) }))
}

/** Los problemas que se arreglan cambiando de vehículo. */
export const esDelVehiculo = (codigo: string) =>
  codigo === 'VEHICLE_NOT_OPERATIONAL' || codigo === 'OVER_CAPACITY'
