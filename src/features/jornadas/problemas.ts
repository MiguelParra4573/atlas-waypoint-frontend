import { duracionEnMinutos } from '../../shared/tiempo'
import type { ProblemaJornada, ResumenJornada } from './types'

const kilos = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 1 })

export const enKilos = (kg: number) => `${kilos.format(kg)} kg`
export const enKilometros = (metros: number) => `${kilos.format(metros / 1000)} km`

/** Lo que hace falta de una jornada para saber qué le pasa. */
export type DatosDeProblemas = Pick<
  ResumenJornada,
  'issues' | 'totalKg' | 'routeStatus' | 'overtimeMinutes'
> & { vehicle: Pick<ResumenJornada['vehicle'], 'capacityKg'> }

export interface Problema {
  codigo: ProblemaJornada
  texto: string
}

/** Lo que hay que resolver de una jornada, dicho con palabras. */
export function problemasDe(j: DatosDeProblemas): Problema[] {
  const tiene = (problema: ProblemaJornada) => j.issues.includes(problema)
  const problemas: Problema[] = []
  const sumar = (codigo: ProblemaJornada, texto: string) => problemas.push({ codigo, texto })
  if (tiene('VEHICLE_NOT_OPERATIONAL')) {
    sumar('VEHICLE_NOT_OPERATIONAL', 'Vehículo fuera de servicio')
  }
  const { capacityKg } = j.vehicle
  if (capacityKg !== null && j.totalKg > capacityKg) {
    sumar('OVER_CAPACITY', `${enKilos(j.totalKg - capacityKg)} de más`)
  } else if (tiene('OVER_CAPACITY')) {
    sumar('OVER_CAPACITY', 'Carga de más')
  }
  if (j.routeStatus === 'MISSING' || tiene('ROUTE_MISSING')) {
    sumar('ROUTE_MISSING', 'Falta el trazo')
  }
  if (j.overtimeMinutes > 0) {
    sumar('OVERTIME', `Se pasa ${duracionEnMinutos(j.overtimeMinutes)}`)
  } else if (tiene('OVERTIME')) sumar('OVERTIME', 'Se pasa del horario')
  return problemas
}
