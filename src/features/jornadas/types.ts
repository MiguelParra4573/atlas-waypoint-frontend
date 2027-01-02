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

export interface PaqueteDeParada {
  deliveryId: string
  code: string
  attempt: number
  recipient: string
  cargoKg: number
  windowStart: string
  windowEnd: string
  status: string
  failureReason?: string | null
  loaded: boolean
}

export interface Parada {
  id: string
  /** A, B... según el orden previsto. */
  letter: string
  address: string
  lat: number
  lon: number
  radiusM: number
  plannedArrivalAt?: string | null
  arrivedAt?: string | null
  departedAt?: string | null
  visitOrder?: number | null
  /** Trazo desde el punto anterior; nulo si falta. */
  legPolyline?: string | null
  packages: PaqueteDeParada[]
}

/** Una jornada completa, como la devuelve `GET /workdays/{id}` y cada cambio. */
export interface Jornada {
  id: string
  /** La que hay que enviar con el siguiente cambio. */
  version: number
  date: string
  vehicle: ResumenJornada['vehicle']
  driverName?: string | null
  center: { id: string; name: string; lat: number; lon: number }
  status: EstadoJornada
  departureAt: string
  returnLimitAt: string
  route: {
    status: 'READY' | 'MISSING'
    distanceM?: number | null
    durationS?: number | null
    plannedReturnAt?: string | null
    overtimeMinutes: number
    /** De la última parada al centro. */
    returnPolyline?: string | null
  }
  totalKg: number
  issues: ProblemaJornada[]
  stops: Parada[]
  /** Ids de parada en el orden de carga: lo último que se entrega entra primero. */
  loadOrder: string[]
}

export interface RutaPendiente {
  id: string
  plate: string
  centerName: string
}

/** Lo que falta de un día. */
export interface AvisoDelDia {
  date: string
  draftWorkdays: RutaPendiente[]
  workdaysWithIssues: (RutaPendiente & { issues: ProblemaJornada[] })[]
  vehiclesWithoutRoute: { id: string; plate: string }[]
}

export interface AvisosDeJornada {
  notices: AvisoDelDia[]
  unscheduledPackages: {
    deliveryId: string
    code: string
    recipient: string
    reason: 'FREE' | 'NOT_DELIVERED'
  }[]
}
