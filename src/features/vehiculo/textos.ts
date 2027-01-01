import { etiquetaEstadoEntrega } from '../../shared/ui/etiquetas'
import type { VehicleDetail } from './vehiculoApi'

/** Cómo se dicen los datos del detalle, igual en la tarjeta de la torre y en la ficha. */
export const conductorDe = (d: VehicleDetail) => d.driverName ?? 'Sin conductor asignado'

export function entregaDe(d: VehicleDetail): string {
  // En un estado final ya no está en curso, aunque el detalle todavía la traiga.
  const final = d.deliveryStatus === 'DELIVERED' || d.deliveryStatus === 'NOT_DELIVERED'
  if (!d.deliveryId || final) return 'Sin entrega en curso'
  return d.deliveryStatus ? etiquetaEstadoEntrega(d.deliveryStatus) : 'En curso'
}
