import type { EstadoSenal, MotivoRechazo } from './gpsApi'

/** «hace 10 s», «hace 3 h»… Un reloj del navegador atrasado nunca da un tiempo negativo. */
export function haceCuanto(iso: string, ahora: number): string {
  const s = Math.max(0, Math.floor((ahora - Date.parse(iso)) / 1000))
  if (s < 5) return 'hace un momento'
  if (s < 60) return `hace ${s} s`
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`
  if (s < 86_400) return `hace ${Math.floor(s / 3600)} h`
  const dias = Math.floor(s / 86_400)
  return dias === 1 ? 'hace 1 día' : `hace ${dias} días`
}

/** El último rechazo, solo si es posterior a la última señal buena. */
export function rechazoVigente({ lastSignal, lastRejection }: EstadoSenal) {
  if (!lastRejection) return null
  if (lastSignal && Date.parse(lastRejection.at) <= Date.parse(lastSignal.receivedAt)) return null
  return lastRejection
}

interface TextoRechazo {
  /** Para la lista, en pocas palabras. */
  corto: string
  que: string
  como: string
}

const RECHAZOS: Record<MotivoRechazo, TextoRechazo> = {
  SIN_VEHICULO: {
    corto: 'sin vehículo asignado',
    que: 'El dato llegó, pero el dispositivo no tiene un vehículo asignado.',
    como: 'Cierra esta ventana, asígnale un vehículo y repite la prueba.',
  },
  TOKEN_INVALIDO: {
    corto: 'dirección que no corresponde',
    que: 'Alguien está enviando datos con una dirección que no corresponde a este dispositivo.',
    como: 'Suele pasar cuando el celular todavía tiene una dirección anterior. Vuelve a copiar la dirección del servidor en la app y repite la prueba.',
  },
  LECTURA_INVALIDA: {
    corto: 'dato no válido',
    que: 'El dato llegó, pero su ubicación o su hora no son válidas.',
    como: 'Deja el equipo a cielo abierto hasta que tenga señal GPS, comprueba su fecha y hora y repite la prueba.',
  },
  DEMASIADAS_LECTURAS: {
    corto: 'envía demasiado seguido',
    que: 'El equipo está enviando datos con demasiada frecuencia.',
    como: 'Alarga el intervalo de envío del equipo, por ejemplo a 10 segundos, y repite la prueba.',
  },
  DISPOSITIVO_DE_BAJA: {
    corto: 'dispositivo dado de baja',
    que: 'El dispositivo está dado de baja.',
    como: 'Reactívalo en la lista y repite la prueba.',
  },
}

/** Un motivo que este frontend aún no conoce se explica en general, sin mostrar su código. */
export const textoRechazo = (motivo: MotivoRechazo): TextoRechazo =>
  RECHAZOS[motivo] ?? {
    corto: 'dato rechazado',
    que: 'El servidor rechazó el dato.',
    como: 'Revisa la configuración del equipo y repite la prueba.',
  }
