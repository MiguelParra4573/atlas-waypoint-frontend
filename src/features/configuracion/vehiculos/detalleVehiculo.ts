import { etiquetaEstadoVehiculo } from '../../../shared/ui/etiquetas'

/** Segunda línea de un vehículo en las listas: tipo, estado y capacidad, lo que se sepa. */
export function detalleVehiculo(datos: {
  tipo?: string | undefined
  estado: string
  capacidadKg?: number | null | undefined
}): string {
  const { tipo, estado, capacidadKg } = datos
  return [
    tipo,
    etiquetaEstadoVehiculo(estado),
    capacidadKg == null ? undefined : `${capacidadKg.toLocaleString('es')} kg`,
  ]
    .filter(Boolean)
    .join(' · ')
}
