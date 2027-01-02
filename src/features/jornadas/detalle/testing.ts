import type { Jornada, Parada, PaqueteDeParada } from '../types'

export const paquete = (code: string, cambios: Partial<PaqueteDeParada> = {}): PaqueteDeParada => ({
  deliveryId: `d-${code}`,
  code,
  attempt: 1,
  recipient: `Cliente de ${code}`,
  cargoKg: 100,
  windowStart: '2027-01-04T09:00:00-05:00',
  windowEnd: '2027-01-04T17:00:00-05:00',
  status: 'PENDING',
  loaded: false,
  ...cambios,
})

export const parada = (
  id: string,
  letter: string,
  address: string,
  cambios: Partial<Parada> = {},
): Parada => ({
  id,
  letter,
  address,
  lat: -0.2,
  lon: -78.5,
  radiusM: 100,
  plannedArrivalAt: '2027-01-04T10:00:00-05:00',
  legPolyline: '_p~iF~ps|U_ulLnnqC',
  packages: [paquete(`PQ-${id}`)],
  ...cambios,
})

export const jornadaDePrueba = (cambios: Partial<Jornada> = {}): Jornada => ({
  id: 'j1',
  version: 3,
  date: '2027-01-04',
  vehicle: { id: 'v1', plate: 'PBA-1234', capacityKg: 1000 },
  driverName: 'Rosa Paz',
  center: { id: 'c1', name: 'Bodega Norte', lat: -0.1, lon: -78.4 },
  status: 'DRAFT',
  departureAt: '2027-01-04T08:00:00-05:00',
  returnLimitAt: '2027-01-04T18:00:00-05:00',
  route: {
    status: 'READY',
    distanceM: 23_400,
    durationS: 20_000,
    plannedReturnAt: '2027-01-04T15:30:00-05:00',
    overtimeMinutes: 0,
    returnPolyline: '_p~iF~ps|U_mqNvxq`@',
  },
  totalKg: 300,
  issues: [],
  stops: [
    parada('s1', 'A', 'Avenida Uno'),
    parada('s2', 'B', 'Calle Dos'),
    parada('s3', 'C', 'Pasaje Tres'),
  ],
  loadOrder: ['s3', 's2', 's1'],
  ...cambios,
})

/** La misma ruta cuando no se pudo calcular por dónde va. */
export function sinTrazo(j: Jornada): Jornada {
  return {
    ...j,
    route: { status: 'MISSING', overtimeMinutes: 0 },
    issues: ['ROUTE_MISSING'],
    stops: j.stops.map((p) => ({ ...p, plannedArrivalAt: null, legPolyline: null })),
  }
}
