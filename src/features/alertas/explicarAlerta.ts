import { duracionEnMinutos as duracion } from '../../shared/tiempo'
import { etiquetaTipoAlerta } from '../../shared/ui/etiquetas'
import type { MotivoDeAlerta } from './alertasApi'

export type AlertaExplicable = MotivoDeAlerta & {
  type: string
  triggeredAt?: string | null
  resolvedAt?: string | null
}

/** Los tipos cuyo dato es un tiempo, que sigue corriendo mientras la alerta está abierta. */
const DE_TIEMPO: ReadonlySet<string> = new Set(['LONG_STOP', 'NO_SIGNAL', 'DELIVERY_DELAYED'])

/**
 * El motivo trae los minutos del momento en que se abrió: se les suma lo que lleva abierta o, si
 * ya se resolvió, lo que estuvo.
 */
function minutosHasta(alerta: AlertaExplicable, medido: number, ahora: number): number {
  const fin = alerta.resolvedAt ? Date.parse(alerta.resolvedAt) : ahora
  const ms = fin - Date.parse(alerta.triggeredAt ?? '')
  return ms > 0 ? medido + Math.floor(ms / 60_000) : medido
}

/** El tipo y, si la alerta salió de una regla propia, su nombre. */
export function tituloDeAlerta(alerta: { type: string; ruleName?: string | null }): string {
  const tipo = etiquetaTipoAlerta(alerta.type)
  return alerta.ruleName ? `${tipo} · ${alerta.ruleName}` : tipo
}

/** Lo que se sabe de cada tipo sin ningún dato del motivo. */
const SIN_MOTIVO: Record<string, string> = {
  SPEEDING: 'Superó el límite de velocidad',
  LONG_STOP: 'Estuvo detenido más tiempo del permitido',
  NO_SIGNAL: 'Dejó de enviar su posición',
  DELIVERY_DELAYED: 'La entrega va con retraso',
  GEOFENCE_EXIT: 'Salió de la zona permitida',
  ZONE_ENTRY: 'Entró a una zona vigilada',
  OFF_HOURS: 'Se movió fuera del horario permitido',
  PICO_Y_PLACA: 'Circuló en horario de pico y placa',
}

function conLimite(texto: string, limite: number | null): string {
  return limite === null ? texto : `${texto} (límite ${duracion(limite)})`
}

/** El dato principal según el tipo; `null` si el motivo no alcanza para decir algo concreto. */
function concreto(
  tipo: string,
  medido: number | null,
  limite: number | null,
  zona: string | null,
): string | null {
  switch (tipo) {
    case 'SPEEDING': {
      if (medido === null) return null
      const velocidad = `${Math.round(medido)} km/h`
      if (limite === null) return velocidad
      return zona
        ? `${velocidad} en zona de ${Math.round(limite)}`
        : `${velocidad} con límite de ${Math.round(limite)}`
    }
    case 'LONG_STOP':
      return medido === null ? null : conLimite(`Detenido ${duracion(medido)}`, limite)
    case 'NO_SIGNAL':
      return medido === null ? null : conLimite(`${duracion(medido)} sin enviar señal`, limite)
    case 'DELIVERY_DELAYED':
      return medido === null ? null : `Entrega con ${duracion(medido)} de retraso`
    default:
      return null
  }
}

/** En estos tipos la zona forma parte de la frase. */
const FRASE_CON_ZONA: Record<string, (zona: string) => string> = {
  GEOFENCE_EXIT: (zona) => `Salió de la zona ${zona}`,
  ZONE_ENTRY: (zona) => `Entró a la zona ${zona}`,
}

/**
 * Qué pasó, en una frase para quien no es técnico. Con el motivo dice las cifras y la zona
 * («78 km/h en zona de 50 · Quito Norte»); sin él, una frase general del tipo. Los tiempos se
 * cuentan hasta `ahora`, o hasta que se resolvió.
 */
export function explicarAlerta(alerta: AlertaExplicable, ahora = Date.now()): string {
  const zona = alerta.zoneName || null
  const enFrase = FRASE_CON_ZONA[alerta.type]
  if (zona && enFrase) return enFrase(zona)
  let medido = alerta.measuredValue ?? null
  if (medido !== null && DE_TIEMPO.has(alerta.type)) medido = minutosHasta(alerta, medido, ahora)
  const texto =
    concreto(alerta.type, medido, alerta.thresholdValue ?? null, zona) ??
    SIN_MOTIVO[alerta.type] ??
    etiquetaTipoAlerta(alerta.type)
  return zona ? `${texto} · ${zona}` : texto
}
