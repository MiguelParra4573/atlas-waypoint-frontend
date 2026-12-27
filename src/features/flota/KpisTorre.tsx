import { useTienePermiso } from '../auth/sessionStore'
import { useKpis, type Kpis } from './kpisApi'
import { Boton } from '../../shared/ui/Boton'
import { Cifra } from '../../shared/ui/Cifra'

interface Props {
  conSenal: number
  total: number
  activos: number
  disponibles: number
  alertasSinReconocer: number | null
  alertasAbiertas: number | null
  /** La cuenta sale solo de las alertas más recientes, porque hay más de las que se piden. */
  alertasParciales?: boolean
}

interface Tarjeta {
  titulo: string
  valor: string
  nota: string
  realzar?: boolean
}

function Kpi({ titulo, valor, nota, realzar = true }: Tarjeta) {
  return (
    <div className="kpi">
      <span className="a-cap">{titulo}</span>
      <p>
        <Cifra className="kpi__valor num" valor={valor} realzar={realzar} />{' '}
        <span className="muted">{nota}</span>
      </p>
    </div>
  )
}

const SIN_DATOS = 'Sin datos'

function notaDeAlertas(abiertas: number | null, parcial: boolean): string {
  if (abiertas === null) return ''
  return parcial ? `entre las más recientes de ${abiertas} abiertas` : `de ${abiertas} abiertas`
}

function porcentaje(valor: number): string {
  return `${valor.toFixed(1)} %`
}

function duracion(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return h > 0 ? `${h} h ${m} min` : `${m} min`
}

/**
 * "Sin datos" no es 0: con `entregasCerradas = 0` (o sin vehículos operativos) el backend manda
 * 0 % porque no hay nada que medir, y eso no es lo mismo que "todas llegaron tarde".
 */
function tarjetasKpis(k: Kpis): Tarjeta[] {
  return [
    {
      titulo: 'Entregas a tiempo',
      valor: k.entregasCerradas === 0 ? SIN_DATOS : porcentaje(k.entregasATiempo),
      nota:
        k.entregasCerradas === 0 ? 'sin entregas cerradas' : `de ${k.entregasCerradas} cerradas`,
    },
    // Crecen mientras la flota anda: realzarlas sería un parpadeo sin noticia.
    { titulo: 'Km recorridos', valor: k.kmRecorridos.toFixed(1), nota: 'hoy', realzar: false },
    {
      titulo: 'Tiempo detenido',
      valor: duracion(k.minutosDetenido),
      nota: 'hoy',
      realzar: false,
    },
    {
      titulo: 'Utilización de flota',
      valor: k.vehiculosOperativos === 0 ? SIN_DATOS : porcentaje(k.utilizacion),
      nota: `${k.vehiculosEnUso} de ${k.vehiculosOperativos} operativos`,
    },
  ]
}

function FranjaKpis() {
  const consulta = useKpis()
  if (consulta.isPending) {
    return (
      <div className="kpis__fila" role="status" aria-label="Cargando indicadores">
        {[0, 1, 2, 3].map((i) => (
          <div className="kpi kpi--esqueleto" key={i} aria-hidden="true">
            <span className="kpi__sk kpi__sk--titulo" />
            <span className="kpi__sk kpi__sk--valor" />
          </div>
        ))}
      </div>
    )
  }
  if (consulta.isError) {
    return (
      <div className="kpis__fila kpis__fila--error">
        <p role="alert">No se pudieron cargar los indicadores del día.</p>
        <Boton icono="reintentar" tamano="sm" onClick={() => void consulta.refetch()}>
          Reintentar
        </Boton>
      </div>
    )
  }
  return (
    <div className="kpis__fila">
      {tarjetasKpis(consulta.data).map((t) => (
        <Kpi key={t.titulo} {...t} />
      ))}
    </div>
  )
}

/**
 * Franja superior: cifras de flota calculadas en el cliente con lo que ya tiene (vivo) y, si el
 * usuario puede ver la operación, los indicadores del día que calcula el backend (`GET /kpis`).
 */
export function KpisTorre({
  conSenal,
  total,
  activos,
  disponibles,
  alertasSinReconocer,
  alertasAbiertas,
  alertasParciales = false,
}: Props) {
  const puedeVerKpis = useTienePermiso('VER_OPERACION')
  return (
    <section className="kpis" aria-label="Indicadores">
      <div className="kpis__fila">
        <Kpi titulo="Vehículos con señal" valor={String(conSenal)} nota={`de ${total}`} />
        <Kpi titulo="Activos" valor={String(activos)} nota="con entrega en curso" />
        <Kpi titulo="Disponibles" valor={String(disponibles)} nota="sin entrega en curso" />
        <Kpi
          titulo="Alertas sin reconocer"
          valor={alertasSinReconocer === null ? '—' : String(alertasSinReconocer)}
          nota={notaDeAlertas(alertasAbiertas, alertasParciales)}
        />
      </div>
      {puedeVerKpis && <FranjaKpis />}
    </section>
  )
}
