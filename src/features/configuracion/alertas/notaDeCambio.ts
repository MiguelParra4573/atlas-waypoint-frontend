import { fechaHora } from '../../../shared/tiempo'

export const notaDeCambio = (fecha: string | null) =>
  fecha ? `Actualizada ${fechaHora(fecha)}` : 'Sin cambios aún'
