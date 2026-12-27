import { reemplazaAGeneral, type Fila } from './filas'
import type { TipoRegla } from './reglasApi'

const DEJA_DE_AVISARSE: Partial<Record<TipoRegla, string>> = {
  SPEEDING: 'los excesos de velocidad',
  LONG_STOP: 'las paradas prolongadas',
  NO_SIGNAL: 'los vehículos sin señal',
  GEOFENCE_EXIT: 'las salidas de zona',
  DELIVERY_DELAYED: 'las entregas retrasadas',
}

const SE_SUMA = 'dejará de avisar. Sus alertas abiertas se cerrarán; el historial se conserva.'

/** Qué deja de vigilarse al apagar la regla de una fila. */
export function mensajeDeDesactivar(fila: Fila): string {
  if (fila.origen.clase === 'pico')
    return 'Dejará de avisarse cuando un vehículo circule restringido por su placa en la zona. La configuración se conserva.'
  if (fila.origen.clase === 'general')
    return `Con la regla de fábrica apagada dejan de generarse alertas nuevas de ${
      DEJA_DE_AVISARSE[fila.tipo] ?? 'este tipo'
    }${
      fila.aplica === 'Toda la flota' ? '' : ' (las reglas propias activas siguen vigilando)'
    }. Las alertas abiertas siguen su curso.`
  if (!reemplazaAGeneral(fila.tipo)) return `«${fila.nombre}» ${SE_SUMA}`
  return `«${fila.nombre}» dejará de vigilar: ${fila.condicion}. Para ${fila.aplica} vuelve a regir la regla de fábrica.`
}

export function mensajeDeEliminar(fila: Fila): string {
  return reemplazaAGeneral(fila.tipo)
    ? `Se eliminará «${fila.nombre}» y para ${fila.aplica} vuelve a regir la regla de fábrica.`
    : `Se eliminará «${fila.nombre}» y ${SE_SUMA}`
}
