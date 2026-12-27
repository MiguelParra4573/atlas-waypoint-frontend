import {
  filtrarEntero,
  filtrarKmh,
  validarLecturasDeExceso,
  validarLimiteGlobal,
  validarParadaMinima,
  validarSinSenal,
  type Filtro,
} from '../../../shared/validacion'
import type { ReglaAlerta, TipoRegla } from './reglasApi'

export type ClaveParametro = 'lecturasDeExceso' | 'limiteGlobalKmh' | 'paradaMinimaS' | 'sinSenalS'

interface Parametro {
  clave: ClaveParametro
  etiqueta: string
  ayuda: string
  /** Textos en una regla propia, si allí el parámetro significa otra cosa. */
  enPropia?: { etiqueta: string; ayuda: string }
  filtrar: Filtro
  validar: (valor: string) => string | null
}

/** Parámetros editables por tipo de regla; GEOFENCE_EXIT y DELIVERY_DELAYED no tienen. */
export const PARAMETROS: Record<TipoRegla, Parametro[]> = {
  SPEEDING: [
    {
      clave: 'lecturasDeExceso',
      etiqueta: 'Lecturas de exceso',
      ayuda: 'Lecturas seguidas sobre el límite antes de alertar (1 a 20).',
      filtrar: filtrarEntero(2),
      validar: validarLecturasDeExceso,
    },
    {
      clave: 'limiteGlobalKmh',
      etiqueta: 'Límite global (km/h)',
      ayuda: 'Rige donde la geocerca no fija su propio límite (5 a 200).',
      enPropia: {
        etiqueta: 'Límite de velocidad (km/h)',
        ayuda: 'De 5 a 200. Si la geocerca fija un límite menor, rige el de la geocerca.',
      },
      filtrar: filtrarKmh,
      validar: validarLimiteGlobal,
    },
  ],
  GEOFENCE_EXIT: [],
  LONG_STOP: [
    {
      clave: 'paradaMinimaS',
      etiqueta: 'Parada mínima (s)',
      ayuda: 'Segundos detenido para considerar la parada prolongada (30 a 7200).',
      filtrar: filtrarEntero(4),
      validar: validarParadaMinima,
    },
  ],
  NO_SIGNAL: [
    {
      clave: 'sinSenalS',
      etiqueta: 'Tiempo sin señal (s)',
      ayuda: 'Segundos sin posición antes de alertar (15 a 3600).',
      filtrar: filtrarEntero(4),
      validar: validarSinSenal,
    },
  ],
  DELIVERY_DELAYED: [],
  PICO_Y_PLACA: [],
  ZONE_ENTRY: [],
  OFF_HOURS: [],
}

/** Lo escrito en cada campo, por clave de parámetro. */
export type ValoresParametros = Record<string, string>

export function valoresDe(tipo: TipoRegla, regla: ReglaAlerta | null): ValoresParametros {
  return Object.fromEntries(
    PARAMETROS[tipo].map((p) => [p.clave, regla?.[p.clave]?.toString() ?? '']),
  )
}

export function validarValores(tipo: TipoRegla, valores: ValoresParametros) {
  return Object.fromEntries(
    PARAMETROS[tipo].map((p) => [p.clave, p.validar(valores[p.clave] ?? '')]),
  )
}

/** Solo los parámetros del tipo: el backend rechaza (422) uno ajeno. */
export function numerosDe(tipo: TipoRegla, valores: ValoresParametros) {
  const numeros: Partial<Record<ClaveParametro, number>> = {}
  for (const p of PARAMETROS[tipo]) numeros[p.clave] = Number(valores[p.clave])
  return numeros
}
