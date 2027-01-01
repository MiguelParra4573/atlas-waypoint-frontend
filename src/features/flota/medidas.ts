import type { CodigoIndicador } from '../../shared/indicadores/catalogo'
import type { Kpis } from './kpisApi'

/** Lo que la torre ya sabe sin pedirlo: sale de las posiciones y alertas en vivo. */
export interface CifrasVivas {
  conSenal: number
  total: number
  alertasSinReconocer: number | null
  alertasAbiertas: number | null
  /** La cuenta sale solo de las alertas más recientes, porque hay más de las que se piden. */
  alertasParciales?: boolean
}

export interface Medida {
  /** Para comparar con la meta, en la unidad del backend. `null` si no hay qué medir. */
  valor: number | null
  texto: string
  nota: string
  /** `false` en lo que crece solo sin parar: realzarlo sería un parpadeo sin noticia. */
  realzar?: boolean
}

const SIN_DATOS = 'Sin datos'

/** Los que no necesitan `GET /kpis`. */
export const EN_VIVO: readonly CodigoIndicador[] = ['VEHICULOS_CON_SENAL', 'ALERTAS_SIN_RECONOCER']

const porcentaje = (valor: number) => `${valor.toFixed(1)} %`

function duracion(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = Math.round(minutos % 60)
  return h > 0 ? `${h} h ${m} min` : `${m} min`
}

const conteo = (valor: number, nota: string): Medida => ({ valor, texto: String(valor), nota })

function notaDeAlertas({ alertasAbiertas, alertasParciales }: CifrasVivas): string {
  if (alertasAbiertas === null) return ''
  return alertasParciales
    ? `entre las más recientes de ${alertasAbiertas} abiertas`
    : `de ${alertasAbiertas} abiertas`
}

export function medidaViva(codigo: CodigoIndicador, v: CifrasVivas): Medida | null {
  if (codigo === 'VEHICULOS_CON_SENAL')
    return {
      valor: v.total === 0 ? null : (v.conSenal * 100) / v.total,
      texto: String(v.conSenal),
      nota: `de ${v.total} · ${v.total - v.conSenal} sin señal`,
    }
  if (codigo === 'ALERTAS_SIN_RECONOCER')
    return {
      valor: v.alertasSinReconocer,
      texto: v.alertasSinReconocer === null ? '—' : String(v.alertasSinReconocer),
      nota: notaDeAlertas(v),
    }
  return null
}

/**
 * "Sin datos" no es 0: con `entregasCerradas = 0` (o sin vehículos operativos) el backend manda
 * 0 % porque no hay nada que medir, y eso no es lo mismo que "todas llegaron tarde".
 */
export function medidaDelDia(codigo: CodigoIndicador, k: Kpis): Medida | null {
  switch (codigo) {
    case 'ENTREGAS_A_TIEMPO':
      return k.entregasCerradas === 0
        ? { valor: null, texto: SIN_DATOS, nota: 'sin entregas cerradas' }
        : {
            valor: k.entregasATiempo,
            texto: porcentaje(k.entregasATiempo),
            nota: `de ${k.entregasCerradas} cerradas`,
          }
    case 'UTILIZACION':
      return {
        valor: k.vehiculosOperativos === 0 ? null : k.utilizacion,
        texto: k.vehiculosOperativos === 0 ? SIN_DATOS : porcentaje(k.utilizacion),
        nota: `${k.vehiculosEnUso} de ${k.vehiculosOperativos} operativos`,
      }
    case 'KM_RECORRIDOS':
      return {
        valor: k.kmRecorridos,
        texto: k.kmRecorridos.toFixed(1),
        nota: 'hoy',
        realzar: false,
      }
    case 'TIEMPO_DETENIDO':
      return {
        valor: k.minutosDetenido,
        texto: duracion(k.minutosDetenido),
        nota: 'hoy',
        realzar: false,
      }
    case 'ENTREGAS_ATRASADAS':
      return conteo(k.entregasAtrasadas, 'ahora')
    case 'EXCESOS_DE_VELOCIDAD':
      return conteo(k.excesosDeVelocidad, 'hoy')
    case 'SALIDAS_DE_ZONA':
      return conteo(k.salidasDeZona, 'hoy')
    case 'TIEMPO_DE_RECONOCIMIENTO':
      return k.minutosParaReconocer === null || k.minutosParaReconocer === undefined
        ? { valor: null, texto: SIN_DATOS, nota: 'ninguna reconocida hoy' }
        : {
            valor: k.minutosParaReconocer,
            texto: duracion(k.minutosParaReconocer),
            nota: 'promedio de hoy',
          }
    default:
      return null
  }
}
