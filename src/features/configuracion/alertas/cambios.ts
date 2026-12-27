import { numerosDe, valoresDe } from './parametros'
import type { DatosPicoYPlaca, ConfiguracionPicoYPlaca } from './picoYPlacaApi'
import type { CambiosRegla, CondicionPropia, CuerpoReglaPropia, ReglaAlerta } from './reglasApi'

// Los `PUT` son del cuerpo completo: para encender o apagar se reenvía lo guardado.

export function cambiosDeGeneral(regla: ReglaAlerta, enabled: boolean): CambiosRegla {
  return {
    enabled,
    severity: regla.severity,
    ...numerosDe(regla.type, valoresDe(regla.type, regla)),
  }
}

export function cuerpoDePropia(regla: ReglaAlerta, enabled: boolean): CuerpoReglaPropia {
  return {
    ...cambiosDeGeneral(regla, enabled),
    type: regla.type as CondicionPropia,
    name: regla.name ?? '',
    vehicleTypes: regla.vehicleTypes,
    ...(regla.geofenceId && { geofenceId: regla.geofenceId }),
    ...(regla.horario && { horario: regla.horario }),
  }
}

export function datosDePico(
  { updatedAt: _fecha, updatedBy: _autor, ...datos }: ConfiguracionPicoYPlaca,
  enabled: boolean,
): DatosPicoYPlaca {
  return { ...datos, enabled }
}
