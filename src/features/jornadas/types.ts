export type EstadoJornada = 'DRAFT' | 'CONFIRMED' | 'IN_PROGRESS' | 'CLOSED' | 'CANCELLED'

export type ProblemaJornada =
  'VEHICLE_NOT_OPERATIONAL' | 'OVER_CAPACITY' | 'ROUTE_MISSING' | 'OVERTIME'

/** Una jornada en el listado de `GET /workdays`: un vehículo y una fecha. */
export interface ResumenJornada {
  id: string
  version: number
  /** `YYYY-MM-DD`, día de Quito. */
  date: string
  vehicle: { id: string; plate: string; capacityKg: number | null }
  center: { id: string; name: string }
  status: EstadoJornada
  stopCount: number
  packageCount: number
  totalKg: number
  routeStatus: 'READY' | 'MISSING'
  distanceM?: number | null
  departureAt: string
  plannedReturnAt?: string | null
  returnLimitAt: string
  /** 0 si la ruta cabe en el horario. */
  overtimeMinutes: number
  issues: ProblemaJornada[]
}
