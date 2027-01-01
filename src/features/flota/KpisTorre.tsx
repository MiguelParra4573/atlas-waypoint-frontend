import { useTienePermiso } from '../auth/sessionStore'
import { usePanelContraido } from '../alertas/usePanelContraido'
import { useIndicadores, type AjusteIndicador } from '../../shared/indicadores/api'
import { INDICADORES, textoDeMeta } from '../../shared/indicadores/catalogo'
import {
  avanceDe,
  cumplimientoDe,
  TEXTO_CUMPLIMIENTO,
  type Cumplimiento,
} from '../../shared/indicadores/cumplimiento'
import { Boton } from '../../shared/ui/Boton'
import { Cifra } from '../../shared/ui/Cifra'
import { useKpis } from './kpisApi'
import { EN_VIVO, medidaDelDia, medidaViva, type CifrasVivas, type Medida } from './medidas'
import './kpis.css'

const ICONO: Record<Cumplimiento, string> = {
  ok: 'i-check',
  wa: 'i-alert',
  er: 'i-alert',
  curso: 'i-clock',
}

/** Lo que se ve si no hay configuración que leer: las dos cifras que la torre ya tiene. */
const SOLO_EN_VIVO: AjusteIndicador[] = EN_VIVO.map((code) => ({
  code,
  visible: true,
  target: null,
}))

interface Tarjeta extends AjusteIndicador {
  medida: Medida | null
  estado: Cumplimiento | null
}

function Kpi({ code, target, medida, estado }: Tarjeta) {
  const { titulo } = INDICADORES[code]
  if (medida === null)
    return (
      <div className="kpi kpi--esqueleto">
        <span className="a-cap">{titulo}</span>
        <span className="kpi__sk" aria-hidden="true" />
      </div>
    )
  return (
    <div className={`kpi${estado ? ` kpi--${estado}` : ''}`}>
      <span className="a-cap">{titulo}</span>
      <p>
        <Cifra className="kpi__valor num" valor={medida.texto} realzar={medida.realzar ?? true} />{' '}
        <span className="kpi__nota">{medida.nota}</span>
      </p>
      {target !== null && (
        <>
          <p className="kpi__meta">
            {estado && (
              <>
                <span className={`i ${ICONO[estado]}`} aria-hidden="true" />
                <strong>{TEXTO_CUMPLIMIENTO[estado]}</strong>{' '}
              </>
            )}
            <span>
              {estado ? '· ' : 'Meta: '}
              {textoDeMeta(code, target)}
            </span>
          </p>
          <span className="kpi__barra" aria-hidden="true">
            <span style={{ width: `${avanceDe(medida.valor, target) * 100}%` }} />
          </span>
        </>
      )}
    </div>
  )
}

/** Plegada, la franja sigue diciendo cómo va el cumplimiento y qué está fuera de meta. */
function Resumen({ tarjetas }: { tarjetas: Tarjeta[] }) {
  const de = (estado: Cumplimiento) => tarjetas.filter((t) => t.estado === estado)
  const fuera = de('er')
  const grupos = (['ok', 'wa', 'er'] as const).filter((e) => de(e).length > 0)
  return (
    <p className="kpis__resumen">
      {grupos.length === 0 && <span>Ningún indicador visible tiene meta.</span>}
      {grupos.map((e) => (
        <span key={e} className={`kpis__grupo kpis__grupo--${e}`}>
          <span className={`i ${ICONO[e]}`} aria-hidden="true" />
          {de(e).length} {TEXTO_CUMPLIMIENTO[e].toLowerCase()}
        </span>
      ))}
      {fuera.length > 0 && (
        <span className="kpis__fuera">
          {fuera.map((t) => `${INDICADORES[t.code].titulo}: ${t.medida?.texto}`).join(' · ')}
        </span>
      )}
    </p>
  )
}

/**
 * Franja superior con los indicadores que eligió el administrador, en su orden. Dos los cuenta la
 * torre con lo que ya tiene en vivo; los demás los calcula el backend (`GET /kpis`).
 */
export function KpisTorre(vivas: CifrasVivas) {
  const puedeVer = useTienePermiso('VER_OPERACION')
  const config = useIndicadores(puedeVer)
  const kpis = useKpis(puedeVer)
  const { contraido, alternar } = usePanelContraido('waypoint.torre.indicadores-ocultos')

  if (puedeVer && config.isPending)
    return (
      <section className="kpis" aria-label="Indicadores">
        <div className="kpis__fila" role="status" aria-label="Cargando indicadores">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div className="kpi kpi--esqueleto" key={i} aria-hidden="true">
              <span className="kpi__sk" />
            </div>
          ))}
        </div>
      </section>
    )

  const fallo = config.isError || (kpis.isError && !kpis.data)
  const tarjetas: Tarjeta[] = (config.data ?? SOLO_EN_VIVO)
    .filter((a) => a.visible)
    // Sin los datos del día, quedan los que cuenta la torre.
    .filter((a) => !fallo || EN_VIVO.includes(a.code))
    .map(({ code, visible, target }) => {
      const medida = medidaViva(code, vivas) ?? (kpis.data ? medidaDelDia(code, kpis.data) : null)
      const estado = cumplimientoDe(code, medida?.valor ?? null, target)
      return { code, visible, target, medida, estado }
    })

  return (
    <section
      className={`kpis${contraido ? ' kpis--contraida' : ''}`}
      aria-label="Indicadores"
      aria-busy={puedeVer && kpis.isPending}
    >
      {contraido ? (
        <Resumen tarjetas={tarjetas} />
      ) : (
        <div className="kpis__fila">
          {tarjetas.map((t) => (
            <Kpi key={t.code} {...t} />
          ))}
        </div>
      )}
      {fallo && (
        <div className="kpis__error">
          <p role="alert">No se pudieron cargar los indicadores del día.</p>
          <Boton
            icono="reintentar"
            tamano="sm"
            onClick={() => {
              if (config.isError) void config.refetch()
              if (kpis.isError) void kpis.refetch()
            }}
          >
            Reintentar
          </Boton>
        </div>
      )}
      <button
        type="button"
        className="a-icon-btn kpis__plegar"
        aria-label={contraido ? 'Mostrar indicadores' : 'Ocultar indicadores'}
        title={contraido ? 'Mostrar indicadores' : 'Ocultar indicadores'}
        aria-expanded={!contraido}
        onClick={alternar}
      >
        <span className={`i i-20 ${contraido ? 'i-down' : 'i-up'}`} aria-hidden="true" />
      </button>
    </section>
  )
}
