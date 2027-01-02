import { duracionEnMinutos } from '../../shared/tiempo'
import type { ResumenJornada } from './types'

const kilos = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 1 })

export const enKilos = (kg: number) => `${kilos.format(kg)} kg`
export const enKilometros = (metros: number) => `${kilos.format(metros / 1000)} km`

/** Lo que hay que resolver de una jornada, dicho con palabras. */
export function problemasDe(j: ResumenJornada): string[] {
  const tiene = (problema: ResumenJornada['issues'][number]) => j.issues.includes(problema)
  const problemas: string[] = []
  if (tiene('VEHICLE_NOT_OPERATIONAL')) problemas.push('Vehículo fuera de servicio')
  const { capacityKg } = j.vehicle
  if (capacityKg !== null && j.totalKg > capacityKg) {
    problemas.push(`${enKilos(j.totalKg - capacityKg)} de más`)
  } else if (tiene('OVER_CAPACITY')) {
    problemas.push('Carga de más')
  }
  if (j.routeStatus === 'MISSING' || tiene('ROUTE_MISSING')) problemas.push('Falta el trazo')
  if (j.overtimeMinutes > 0) problemas.push(`Se pasa ${duracionEnMinutos(j.overtimeMinutes)}`)
  else if (tiene('OVERTIME')) problemas.push('Se pasa del horario')
  return problemas
}
