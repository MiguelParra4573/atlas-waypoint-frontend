import { enumerar } from '../../../shared/picoYPlaca'
import { etiquetaTipoAlerta } from '../../../shared/ui/etiquetas'
import type { Geocerca } from '../geocercas/geocercasApi'
import type { ConfiguracionPicoYPlaca } from './picoYPlacaApi'
import type { ReglaAlerta, SeveridadRegla, TipoRegla } from './reglasApi'
import { condicionDe, condicionDePico } from './resumen'
import { avisoZonaDeRegla, zonaElegida } from './useZonas'

/** De dónde sale una fila, que decide cómo se edita y qué admite. */
export type Origen =
  | { clase: 'general' | 'propia'; regla: ReglaAlerta }
  | { clase: 'pico'; config: ConfiguracionPicoYPlaca }

export interface Fila {
  clave: string
  nombre: string
  /** Línea discreta bajo el nombre: el tipo de una regla propia o que es de fábrica. */
  detalle: string
  tipo: TipoRegla
  deFabrica: boolean
  condicion: string
  aplica: string
  severidad: SeveridadRegla
  activa: boolean
  avisos: string[]
  /** La zona guardada está inactiva o ya no existe. */
  zonaConProblema: boolean
  origen: Origen
}

interface Contexto {
  zonas: Geocerca[] | undefined
  nombreDe: (codigo: string) => string
}

const flotaSalvo = (codigos: string[], nombreDe: Contexto['nombreDe']) =>
  codigos.length === 0 ? 'Toda la flota' : `Toda la flota, salvo ${enumerar(codigos.map(nombreDe))}`

function filaDeRegla(regla: ReglaAlerta, todas: ReglaAlerta[], contexto: Contexto): Fila {
  const propia = regla.deFabrica === false
  const { zona, problema } = zonaElegida(
    regla.type === 'ZONE_ENTRY' ? (regla.geofenceId ?? null) : null,
    contexto.zonas,
  )
  // Una regla propia activa reemplaza a la de fábrica para sus tipos de vehículo.
  const reemplazados = todas
    .filter((r) => r.deFabrica === false && r.type === regla.type && r.enabled)
    .flatMap((r) => r.vehicleTypes)
  const tipo = etiquetaTipoAlerta(regla.type)
  return {
    clave: propia ? (regla.id ?? '') : regla.type,
    nombre: propia ? (regla.name ?? tipo) : tipo,
    detalle: propia ? tipo : 'De fábrica',
    tipo: regla.type,
    deFabrica: !propia,
    condicion: condicionDe(regla, zona?.name),
    aplica: propia
      ? regla.vehicleTypes.map(contexto.nombreDe).join(', ')
      : flotaSalvo(reemplazaAGeneral(regla.type) ? reemplazados : [], contexto.nombreDe),
    severidad: regla.severity,
    activa: regla.enabled,
    avisos: problema ? [avisoZonaDeRegla(zona)] : [],
    zonaConProblema: problema !== null,
    origen: { clase: propia ? 'propia' : 'general', regla },
  }
}

function filaDePico(config: ConfiguracionPicoYPlaca, contexto: Contexto): Fila {
  const { zona, problema } = zonaElegida(config.geofenceId, contexto.zonas)
  const sinDigitos = Object.values(config.digitsByDay).every((d) => !d?.length)
  return {
    clave: 'PICO_Y_PLACA',
    nombre: etiquetaTipoAlerta('PICO_Y_PLACA'),
    detalle: 'De fábrica',
    tipo: 'PICO_Y_PLACA',
    deFabrica: true,
    condicion: condicionDePico(
      config,
      config.geofenceId ? (zona ? `«${zona.name}»` : 'la zona elegida') : null,
    ),
    aplica: flotaSalvo(config.excludedVehicleTypes, contexto.nombreDe),
    severidad: config.severity,
    activa: config.enabled,
    avisos: [
      ...(problema ? [problema] : []),
      ...(zona?.fleetWide
        ? [`«${zona.name}» está marcada para toda la flota: genera alertas de salida de zona.`]
        : []),
      ...(sinDigitos ? ['Ningún día tiene restricción'] : []),
    ],
    zonaConProblema: problema !== null,
    origen: { clase: 'pico', config },
  }
}

/** Las que pueden tener una regla propia que las reemplaza; las demás se suman. */
export const reemplazaAGeneral = (tipo: TipoRegla) => tipo !== 'ZONE_ENTRY' && tipo !== 'OFF_HOURS'

/** Primero las de fábrica, con el pico y placa, y luego las propias en el orden del servidor. */
export function filasDe(
  reglas: ReglaAlerta[],
  pico: ConfiguracionPicoYPlaca | undefined,
  contexto: Contexto,
): Fila[] {
  // El pico y placa sale de su propia configuración, no de la lista general.
  const filas = reglas
    .filter((r) => r.type !== 'PICO_Y_PLACA')
    .map((r) => filaDeRegla(r, reglas, contexto))
  return [
    ...filas.filter((f) => f.deFabrica),
    ...(pico ? [filaDePico(pico, contexto)] : []),
    ...filas.filter((f) => !f.deFabrica),
  ]
}
