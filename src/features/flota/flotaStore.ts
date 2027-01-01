import { create } from 'zustand'
import type {
  EstadoConexion,
  EventoDeFlota,
  UltimaPosicion,
  VehicleStatus,
  VehiculoEnVivo,
} from './types'

interface FlotaState {
  vehiculos: Record<string, VehiculoEnVivo>
  conexion: EstadoConexion
  /** Reemplaza el estado con el snapshot (se descartan los vehículos sin placa o estado). */
  cargar: (posiciones: UltimaPosicion[]) => void
  /** Vuelve a aplicar el snapshot sin perder las posiciones más nuevas que ya llegaron en vivo. */
  refrescar: (posiciones: UltimaPosicion[]) => void
  /** Aplica un evento del stream. Los tipos desconocidos y los vehículos ajenos se ignoran. */
  aplicarEvento: (evento: EventoDeFlota) => void
  setConexion: (conexion: EstadoConexion) => void
  reiniciar: () => void
}

function numero(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null
}

const ESTADOS: readonly string[] = ['IDLE', 'ACTIVE', 'MAINTENANCE', 'DECOMMISSIONED']

function esEstado(valor: string | null): valor is VehicleStatus {
  return valor !== null && ESTADOS.includes(valor)
}

function delSnapshot(posiciones: UltimaPosicion[]): Record<string, VehiculoEnVivo> {
  const vehiculos: Record<string, VehiculoEnVivo> = {}
  for (const p of posiciones) {
    if (p.plate === null || !esEstado(p.status)) continue
    vehiculos[p.vehicleId] = {
      id: p.vehicleId,
      plate: p.plate,
      status: p.status,
      lat: p.lat,
      lon: p.lon,
      speedKmh: p.speedKmh,
      speedLimitKmh: p.speedLimitKmh ?? null,
      speedLimitZone: p.speedLimitZone ?? null,
      headingDeg: p.headingDeg,
      ts: p.ts,
    }
  }
  return vehiculos
}

export const useFlotaStore = create<FlotaState>((set) => ({
  vehiculos: {},
  conexion: 'conectando',
  cargar: (posiciones) => set({ vehiculos: delSnapshot(posiciones) }),
  refrescar: (posiciones) =>
    set((s) => {
      const vehiculos = delSnapshot(posiciones)
      for (const [id, nuevo] of Object.entries(vehiculos)) {
        const actual = s.vehiculos[id]
        if (actual && Date.parse(actual.ts) > Date.parse(nuevo.ts)) {
          vehiculos[id] = { ...actual, plate: nuevo.plate, status: nuevo.status }
        }
      }
      return { vehiculos }
    }),
  aplicarEvento: (evento) => {
    if (evento.tipo !== 'position' && evento.tipo !== 'POSICION') return
    const lat = numero(evento.datos['lat'])
    const lon = numero(evento.datos['lon'])
    if (lat === null || lon === null) return
    set((s) => {
      const actual = s.vehiculos[evento.vehicleId]
      if (!actual) return s
      const ts = typeof evento.datos['ts'] === 'string' ? evento.datos['ts'] : actual.ts
      // Lo que el evento no trae no se arrastra de la lectura anterior.
      const speedKmh = numero(evento.datos['speedKmh'])
      const headingDeg = numero(evento.datos['headingDeg'])
      const zona = evento.datos['speedLimitZone']
      const movido = {
        ...actual,
        lat,
        lon,
        ts,
        speedKmh,
        speedLimitKmh: numero(evento.datos['speedLimitKmh']),
        speedLimitZone: typeof zona === 'string' ? zona : null,
        headingDeg,
      }
      return { vehiculos: { ...s.vehiculos, [actual.id]: movido } }
    })
  },
  setConexion: (conexion) => set({ conexion }),
  reiniciar: () => set({ vehiculos: {}, conexion: 'conectando' }),
}))
