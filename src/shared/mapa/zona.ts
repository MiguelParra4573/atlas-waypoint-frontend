import { entradaDe } from '../ui/catalogo'

/** Lo que hace falta de una geocerca para dibujarla y contarla. */
export interface ZonaDibujada {
  name: string
  polygon: readonly { lat: number; lon: number }[]
  purpose: string
  active: boolean
  /** `null`: rige el límite global. */
  speedLimitKmh: number | null
  /** `null`: el servidor no lo dice. */
  vehiclesInside: number | null
}

export const vehiculosDentro = (n: number) => `${n} ${n === 1 ? 'vehículo' : 'vehículos'} dentro`

/** «Riesgo · 40 km/h · 2 vehículos dentro». */
export function descripcionDeZona(zona: ZonaDibujada): string {
  return [
    entradaDe('proposito', zona.purpose).etiqueta,
    zona.speedLimitKmh === null ? null : `${zona.speedLimitKmh} km/h`,
    !zona.active ? 'inactiva' : null,
    zona.vehiclesInside === null ? null : vehiculosDentro(zona.vehiclesInside),
  ]
    .filter(Boolean)
    .join(' · ')
}
