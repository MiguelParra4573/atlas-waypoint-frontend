import { create } from 'zustand'
import type {
  EstadoConexion,
  EventoDeFlota,
  UltimaPosicion,
  VehiculoEnVivo,
  VehiculoResumen,
} from './types'

interface FlotaState {
  vehiculos: Record<string, VehiculoEnVivo>
  conexion: EstadoConexion
  /** Reemplaza el estado con el snapshot cruzado con el catálogo (se descartan sin catálogo). */
  cargar: (posiciones: UltimaPosicion[], catalogo: VehiculoResumen[]) => void
  /** Aplica un evento del stream. Los tipos desconocidos y los vehículos ajenos se ignoran. */
  aplicarEvento: (evento: EventoDeFlota) => void
  setConexion: (conexion: EstadoConexion) => void
  reiniciar: () => void
}

function numero(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null
}

export const useFlotaStore = create<FlotaState>((set) => ({
  vehiculos: {},
  conexion: 'conectando',
  cargar: (posiciones, catalogo) => {
    const porId = new Map(catalogo.map((v) => [v.id, v]))
    const vehiculos: Record<string, VehiculoEnVivo> = {}
    for (const p of posiciones) {
      const v = porId.get(p.vehicleId)
      if (!v) continue
      vehiculos[v.id] = {
        id: v.id,
        plate: v.plate,
        status: v.status,
        lat: p.lat,
        lon: p.lon,
        speedKmh: p.speedKmh,
        ts: p.ts,
      }
    }
    set({ vehiculos })
  },
  aplicarEvento: (evento) => {
    if (evento.tipo !== 'position' && evento.tipo !== 'POSICION') return
    const lat = numero(evento.datos['lat'])
    const lon = numero(evento.datos['lon'])
    if (lat === null || lon === null) return
    set((s) => {
      const actual = s.vehiculos[evento.vehicleId]
      if (!actual) return s
      const ts = typeof evento.datos['ts'] === 'string' ? evento.datos['ts'] : actual.ts
      const speedKmh = numero(evento.datos['speedKmh'])
      return { vehiculos: { ...s.vehiculos, [actual.id]: { ...actual, lat, lon, ts, speedKmh } } }
    })
  },
  setConexion: (conexion) => set({ conexion }),
  reiniciar: () => set({ vehiculos: {}, conexion: 'conectando' }),
}))
