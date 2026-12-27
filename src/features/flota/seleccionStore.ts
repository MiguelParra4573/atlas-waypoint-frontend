import { create } from 'zustand'
import type { VehicleAlert } from '../vehiculo/vehiculoApi'
import type { FiltroEstado } from './listaFlota'

/** Lo que hay que quedarse sobre un círculo para que aparezca su tarjeta. */
export const RETARDO_APARECER_MS = 150
/** Margen al salir del círculo para llegar a la tarjeta sin que se cierre. */
export const MARGEN_SALIR_MS = 250

export interface Fijado {
  id: string
  /** Alerta que la tarjeta muestra desplegada, tal como estaba al pulsarla. */
  alerta: VehicleAlert | null
}

/** Dónde cae en el mapa el vehículo de la tarjeta, en píxeles. */
export interface Ancla {
  id: string
  x: number
  y: number
  ancho: number
  alto: number
  /** Cambia cuando se mueve el mapa, no cuando se mueve el vehículo. */
  version: number
}

interface SeleccionState {
  /** Vehículo bajo el puntero o el foco: se resalta en el mapa y en la lista. */
  senalado: string | null
  /** Vehículo cuya tarjeta se ve solo mientras el puntero está encima. */
  previa: string | null
  fijado: Fijado | null
  /** Petición al mapa de acercarse; cada una es un objeto nuevo. */
  enfoque: { id: string } | null
  ancla: Ancla | null
  /** A dónde devolver el foco al cerrar la tarjeta. */
  origen: HTMLElement | null
  /** Búsqueda y filtro de la lista de la torre: siguen ahí al volver de otra pantalla. */
  busqueda: string
  filtro: FiltroEstado
  /** Vehículo cuya ficha se abrió: al volver con «atrás» reaparece su tarjeta. */
  visto: string | null
  buscar: (busqueda: string) => void
  filtrar: (filtro: FiltroEstado) => void
  recordar: (visto: string | null) => void
  senalar: (id: string | null) => void
  entrarCirculo: (id: string) => void
  salirCirculo: () => void
  entrarTarjeta: () => void
  salirTarjeta: () => void
  fijar: (id: string, alerta?: VehicleAlert | null) => void
  /** Acerca el mapa al vehículo sin tocar la tarjeta. */
  acercar: (id: string) => void
  /** Fija la tarjeta y además acerca el mapa al vehículo. */
  ubicar: (id: string, alerta?: VehicleAlert | null) => void
  cerrar: () => void
  ponerAncla: (ancla: Ancla | null) => void
  reiniciar: () => void
}

let relojAparecer: ReturnType<typeof setTimeout> | undefined
let relojSalir: ReturnType<typeof setTimeout> | undefined

function detenerRelojes() {
  clearTimeout(relojAparecer)
  clearTimeout(relojSalir)
}

const VACIO = {
  senalado: null,
  previa: null,
  fijado: null,
  enfoque: null,
  ancla: null,
  origen: null,
}

export const useSeleccionStore = create<SeleccionState>((set, get) => {
  const cerrarLuego = () => {
    clearTimeout(relojSalir)
    relojSalir = setTimeout(() => set({ previa: null }), MARGEN_SALIR_MS)
  }
  return {
    ...VACIO,
    // Fuera de VACIO: cerrar la tarjeta o salir de la torre no los borra.
    busqueda: '',
    filtro: 'TODOS',
    visto: null,
    buscar: (busqueda) => set({ busqueda }),
    filtrar: (filtro) => set({ filtro }),
    recordar: (visto) => set({ visto }),
    senalar: (senalado) => set({ senalado }),
    entrarCirculo: (id) => {
      detenerRelojes()
      set({ senalado: id })
      // Con una tarjeta fijada, pasar por otro círculo no la reemplaza.
      if (get().fijado) return
      relojAparecer = setTimeout(() => set({ previa: id }), RETARDO_APARECER_MS)
    },
    salirCirculo: () => {
      clearTimeout(relojAparecer)
      set({ senalado: null })
      cerrarLuego()
    },
    entrarTarjeta: detenerRelojes,
    salirTarjeta: cerrarLuego,
    fijar: (id, alerta = null) => {
      detenerRelojes()
      const activo = document.activeElement
      const fuera = activo instanceof HTMLElement && !activo.closest('.tarjeta')
      const fijado = { id, alerta }
      set({ fijado, previa: null, enfoque: null, ...(fuera && { origen: activo }) })
    },
    acercar: (id) => set({ enfoque: { id } }),
    ubicar: (id, alerta) => {
      get().fijar(id, alerta)
      get().acercar(id)
    },
    cerrar: () => {
      detenerRelojes()
      set(VACIO)
    },
    ponerAncla: (ancla) => set({ ancla }),
    reiniciar: () => {
      detenerRelojes()
      set(VACIO)
    },
  }
})
