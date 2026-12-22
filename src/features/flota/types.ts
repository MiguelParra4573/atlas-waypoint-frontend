/** Estado del vehículo (`VehicleStatusDto` del backend). */
export type VehicleStatus = 'IDLE' | 'ACTIVE' | 'MAINTENANCE' | 'DECOMMISSIONED'

/** `GET /fleet/snapshot`: la última posición de cada vehículo. */
export interface UltimaPosicion {
  vehicleId: string
  ts: string
  lat: number
  lon: number
  speedKmh: number | null
  headingDeg: number | null
}

/** Elemento de `GET /vehicles` (solo lo que usa la pantalla). */
export interface VehiculoResumen {
  id: string
  plate: string
  status: VehicleStatus
}

export interface VehiculoPagina {
  items: VehiculoResumen[]
  page: number
  size: number
  total: number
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
  ts: string
}

export type EstadoConexion = 'conectando' | 'conectado' | 'reconectando'
