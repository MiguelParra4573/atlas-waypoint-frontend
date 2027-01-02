/**
 * El catálogo de estados y tipos: por cada código, su etiqueta, color e icono, en el orden en que
 * se listan. Lo usan los filtros, las etiquetas y los totales; sumar un estado es tocar solo esto.
 */
import {
  etiquetaEstadoAlerta,
  etiquetaEstadoEntrega,
  etiquetaEstadoJornada,
  etiquetaEstadoUsuario,
  etiquetaEstadoVehiculo,
  etiquetaFilaDeCarga,
  etiquetaProposito,
  etiquetaSeveridad,
  etiquetaTipoAlerta,
  tonoEstadoVehiculo,
  tonoSeveridad,
  type Tono,
} from './etiquetas'

export interface EntradaCatalogo {
  codigo: string
  etiqueta: string
  tono: Tono
  /** Clase `.i-*`. */
  icono: string
}

interface Catalogo {
  etiqueta: (codigo: string) => string
  tono: (codigo: string) => Tono
  /** En el orden en que se muestran. */
  iconos: Readonly<Record<string, string>>
}

const segun =
  (tonos: Record<string, Tono>) =>
  (codigo: string): Tono =>
    tonos[codigo] ?? 'ne'

export const CATALOGOS = {
  vehiculo: {
    etiqueta: etiquetaEstadoVehiculo,
    tono: tonoEstadoVehiculo,
    iconos: {
      ACTIVE: 'i-nav',
      IDLE: 'i-check',
      MAINTENANCE: 'i-settings',
      DECOMMISSIONED: 'i-ban',
    },
  },
  entrega: {
    etiqueta: etiquetaEstadoEntrega,
    tono: segun({ IN_TRANSIT: 'in', DELAYED: 'wa', DELIVERED: 'ok', NOT_DELIVERED: 'er' }),
    iconos: {
      PENDING: 'i-clock',
      IN_TRANSIT: 'i-truck',
      DELAYED: 'i-late',
      DELIVERED: 'i-check',
      NOT_DELIVERED: 'i-ban',
    },
  },
  jornada: {
    etiqueta: etiquetaEstadoJornada,
    tono: segun({ DRAFT: 'wa', CONFIRMED: 'ok', IN_PROGRESS: 'in' }),
    iconos: {
      DRAFT: 'i-pencil',
      CONFIRMED: 'i-check',
      IN_PROGRESS: 'i-truck',
      CLOSED: 'i-warehouse',
      CANCELLED: 'i-ban',
    },
  },
  filaDeCarga: {
    etiqueta: etiquetaFilaDeCarga,
    tono: segun({ ERROR: 'er', UNRESOLVED: 'wa', OK: 'ok' }),
    iconos: { ERROR: 'i-alert', UNRESOLVED: 'i-pin', OK: 'i-check' },
  },
  estadoAlerta: {
    etiqueta: etiquetaEstadoAlerta,
    tono: segun({ ACTIVE: 'in', RESOLVED: 'ok' }),
    iconos: { ACTIVE: 'i-alert', ACKNOWLEDGED: 'i-eye', RESOLVED: 'i-check' },
  },
  gravedad: {
    etiqueta: etiquetaSeveridad,
    tono: tonoSeveridad,
    iconos: { HIGH: 'i-alert', MEDIUM: 'i-alert', LOW: 'i-alert' },
  },
  tipoAlerta: {
    etiqueta: etiquetaTipoAlerta,
    tono: segun({}),
    iconos: {
      SPEEDING: 'i-gauge',
      LONG_STOP: 'i-pause',
      NO_SIGNAL: 'i-wifioff',
      DELIVERY_DELAYED: 'i-late',
      GEOFENCE_EXIT: 'i-logout',
      ZONE_ENTRY: 'i-log-in',
      OFF_HOURS: 'i-clock',
      PICO_Y_PLACA: 'i-calendar-days',
    },
  },
  /** Para qué sirve una geocerca. */
  proposito: {
    etiqueta: etiquetaProposito,
    tono: segun({ DELIVERY: 'ok', SLOW_ZONE: 'wa', RISK: 'er', DEPOT: 'in' }),
    iconos: {
      DELIVERY: 'i-truck',
      SLOW_ZONE: 'i-gauge',
      RISK: 'i-alert',
      DEPOT: 'i-warehouse',
      OTHER: 'i-pentagon',
    },
  },
  /** Para lo que el servidor marca con `active`: usuarios, conductores, centros… */
  usuario: {
    etiqueta: etiquetaEstadoUsuario,
    tono: segun({ ACTIVE: 'ok' }),
    iconos: { ACTIVE: 'i-check', INACTIVE: 'i-ban' },
  },
} satisfies Record<string, Catalogo>

export type NombreCatalogo = keyof typeof CATALOGOS

/** Los códigos del catálogo, en su orden. */
export function codigosDe(catalogo: NombreCatalogo): string[] {
  return Object.keys(CATALOGOS[catalogo].iconos)
}

/** Un código que el servidor añada después se ve legible, en tono neutro. */
export function entradaDe(catalogo: NombreCatalogo, codigo: string): EntradaCatalogo {
  const { etiqueta, tono, iconos }: Catalogo = CATALOGOS[catalogo]
  return {
    codigo,
    etiqueta: etiqueta(codigo),
    tono: tono(codigo),
    icono: iconos[codigo] ?? 'i-minus',
  }
}

/** Opciones de un filtro; `soloEstos` recorta los que la pantalla no admite. */
export function opcionesDe(catalogo: NombreCatalogo, soloEstos?: readonly string[]) {
  return codigosDe(catalogo)
    .filter((codigo) => !soloEstos || soloEstos.includes(codigo))
    .map((codigo) => ({ valor: codigo, etiqueta: entradaDe(catalogo, codigo).etiqueta }))
}
