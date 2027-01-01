/** Los códigos de `kpi.domain.Indicador` del backend. Uno nuevo se programa en los dos lados. */
export const CODIGOS_INDICADOR = [
  'VEHICULOS_CON_SENAL',
  'ALERTAS_SIN_RECONOCER',
  'ENTREGAS_A_TIEMPO',
  'UTILIZACION',
  'KM_RECORRIDOS',
  'TIEMPO_DETENIDO',
  'ENTREGAS_ATRASADAS',
  'EXCESOS_DE_VELOCIDAD',
  'SALIDAS_DE_ZONA',
  'TIEMPO_DE_RECONOCIMIENTO',
] as const
export type CodigoIndicador = (typeof CODIGOS_INDICADOR)[number]

export interface DefinicionIndicador {
  titulo: string
  /** Qué mide, para quien lo elige en Configuración. */
  descripcion: string
  /** En qué se escribe y se lee la meta. */
  unidad: '%' | 'km' | 'h' | 'min' | ''
  /** La meta es un mínimo que alcanzar o un máximo que no pasar. */
  meta: 'minimo' | 'maximo'
  metaMaxima: number
  /** Cuántas unidades del backend hay en una de `unidad`: el tiempo detenido llega en minutos. */
  porUnidad: number
  /** Crece durante el día: no llegar todavía a su mínimo no es incumplirlo. */
  acumula?: boolean
}

export const INDICADORES: Record<CodigoIndicador, DefinicionIndicador> = {
  VEHICULOS_CON_SENAL: {
    titulo: 'Vehículos con señal',
    descripcion: 'Parte de la flota operativa que está reportando ahora.',
    unidad: '%',
    meta: 'minimo',
    metaMaxima: 100,
    porUnidad: 1,
  },
  ALERTAS_SIN_RECONOCER: {
    titulo: 'Alertas sin reconocer',
    descripcion: 'Alertas abiertas que todavía nadie atiende.',
    unidad: '',
    meta: 'maximo',
    metaMaxima: 100_000,
    porUnidad: 1,
  },
  ENTREGAS_A_TIEMPO: {
    titulo: 'Entregas a tiempo',
    descripcion: 'De las entregas cerradas hoy, las que llegaron dentro de su ventana.',
    unidad: '%',
    meta: 'minimo',
    metaMaxima: 100,
    porUnidad: 1,
  },
  UTILIZACION: {
    titulo: 'Utilización de flota',
    descripcion: 'Vehículos con una entrega en curso sobre los operativos.',
    unidad: '%',
    meta: 'minimo',
    metaMaxima: 100,
    porUnidad: 1,
  },
  KM_RECORRIDOS: {
    titulo: 'Km recorridos',
    descripcion: 'Distancia de toda la flota en el día.',
    unidad: 'km',
    meta: 'minimo',
    metaMaxima: 1_000_000,
    porUnidad: 1,
    acumula: true,
  },
  TIEMPO_DETENIDO: {
    titulo: 'Tiempo detenido',
    descripcion: 'Horas sin moverse, sumadas en toda la flota durante el día.',
    unidad: 'h',
    meta: 'maximo',
    metaMaxima: 16_000,
    porUnidad: 60,
  },
  ENTREGAS_ATRASADAS: {
    titulo: 'Entregas atrasadas',
    descripcion: 'Entregas abiertas que ya pasaron su ventana.',
    unidad: '',
    meta: 'maximo',
    metaMaxima: 100_000,
    porUnidad: 1,
  },
  EXCESOS_DE_VELOCIDAD: {
    titulo: 'Excesos de velocidad',
    descripcion: 'Alertas de exceso de velocidad abiertas hoy.',
    unidad: '',
    meta: 'maximo',
    metaMaxima: 100_000,
    porUnidad: 1,
  },
  SALIDAS_DE_ZONA: {
    titulo: 'Salidas de zona',
    descripcion: 'Veces que un vehículo salió hoy de su zona asignada.',
    unidad: '',
    meta: 'maximo',
    metaMaxima: 100_000,
    porUnidad: 1,
  },
  TIEMPO_DE_RECONOCIMIENTO: {
    titulo: 'Tiempo de reconocimiento',
    descripcion: 'Promedio entre que una alerta de hoy se abre y alguien la reconoce.',
    unidad: 'min',
    meta: 'maximo',
    metaMaxima: 100_000,
    porUnidad: 1,
  },
}

/** La meta como se lee: "95 % o más", "máximo 10". Recibe la del backend, en su unidad. */
export function textoDeMeta(codigo: CodigoIndicador, meta: number): string {
  const { unidad, meta: tipo, porUnidad } = INDICADORES[codigo]
  const cifra = `${Number((meta / porUnidad).toFixed(2))}${unidad && ` ${unidad}`}`
  return tipo === 'minimo' ? `${cifra} o más` : `máximo ${cifra}`
}
