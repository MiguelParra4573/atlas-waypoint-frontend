/** Estado del vehículo (`VehicleStatusDto` del backend). */
export type VehicleStatus = 'IDLE' | 'ACTIVE' | 'MAINTENANCE' | 'DECOMMISSIONED'

/**
 * `GET /fleet/snapshot`: la última posición de cada vehículo, con su placa y estado.
 * `plate` y `status` vienen nulos si el vehículo no está en el catálogo.
 */
export interface UltimaPosicion {
  vehicleId: string
  ts: string
  lat: number
  lon: number
  speedKmh: number | null
  /** Límite que rige donde está; falta si el backend no lo envía. */
  speedLimitKmh?: number | null
  /** La geocerca que pone el límite; nula si es el general. */
  speedLimitZone?: string | null
  headingDeg: number | null
  plate: string | null
  status: string | null
}

/** `data` de cada evento SSE (`EventoDeFlotaResponse`). */
export interface EventoDeFlota {
  schemaVersion: number
  tipo: string
  vehicleId: string
  datos: Record<string, unknown>
}

/** Un vehículo tal como lo pinta la pantalla: datos del catálogo más la última posición. */
export interface VehiculoEnVivo {
  id: string
  plate: string
  status: VehicleStatus
  lat: number
  lon: number
  speedKmh: number | null
  /** Límite que rige donde está; falta si el backend no lo envía. */
  speedLimitKmh?: number | null
  /** La geocerca que pone el límite; nula si es el general. */
  speedLimitZone?: string | null
  /** Rumbo en grados (0 = norte, sentido horario). */
  headingDeg: number | null
  ts: string
}

export type EstadoConexion = 'conectando' | 'conectado' | 'reconectando' | 'esperando'
