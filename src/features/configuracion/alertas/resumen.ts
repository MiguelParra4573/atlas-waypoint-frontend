import { textoFranjas } from '../../../shared/picoYPlaca'
import { etiquetaTipoAlerta } from '../../../shared/ui/etiquetas'
import { resumenFueraDeHorario, resumenZona } from './horario'
import type { ConfiguracionPicoYPlaca } from './picoYPlacaApi'
import type { ReglaAlerta } from './reglasApi'

/** `90 s` → «1 min 30 s», `2400` → «40 min», `7200` → «2 h». */
export function textoDuracion(segundos: number): string {
  if (segundos < 60) return `${segundos} s`
  const partes = [
    [Math.floor(segundos / 3600), 'h'],
    [Math.floor((segundos % 3600) / 60), 'min'],
    [segundos % 60, 's'],
  ] as const
  return partes
    .filter(([n]) => n > 0)
    .map(([n, unidad]) => `${n} ${unidad}`)
    .join(' ')
}

/** Qué vigila una regla, en una frase. `zona` es el nombre de la de una regla de entrada. */
export function condicionDe(regla: ReglaAlerta, zona = 'la zona elegida'): string {
  switch (regla.type) {
    case 'SPEEDING': {
      const lecturas = regla.lecturasDeExceso
      return `Más de ${regla.limiteGlobalKmh} km/h en ${lecturas} ${
        lecturas === 1 ? 'lectura' : 'lecturas seguidas'
      }`
    }
    case 'LONG_STOP':
      return `Detenido más de ${textoDuracion(regla.paradaMinimaS ?? 0)}`
    case 'NO_SIGNAL':
      return `Sin señal durante más de ${textoDuracion(regla.sinSenalS ?? 0)}`
    case 'GEOFENCE_EXIT':
      return 'Sale de su zona asignada'
    case 'DELIVERY_DELAYED':
      return 'Una entrega se retrasa'
    case 'ZONE_ENTRY':
      return resumenZona(zona, regla.horario)
    case 'OFF_HOURS':
      return regla.horario ? resumenFueraDeHorario(regla.horario) : '—'
    default:
      return etiquetaTipoAlerta(regla.type)
  }
}

/** Qué vigila el pico y placa; `zona` es `null` mientras no se haya elegido ninguna. */
export function condicionDePico(config: ConfiguracionPicoYPlaca, zona: string | null): string {
  const donde = zona === null ? 'Sin zona elegida' : `Placa restringida en ${zona}`
  return `${donde} · ${textoFranjas(config.timeRanges)}`
}
