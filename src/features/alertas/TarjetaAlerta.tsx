import { Link } from 'react-router'
import {
  etiquetaEstadoAlerta,
  etiquetaSeveridad,
  etiquetaTipoAlerta,
  nivelSeveridad,
  tonoSeveridad,
} from '../../shared/ui/etiquetas'
import type { Alert } from './alertasApi'
import { hora } from '../../shared/tiempo'

interface Props {
  alerta: Alert
  /** Placa del vehículo si se conoce; si no, se muestra su identificador. */
  placa?: string | undefined
  /** `null` oculta el botón (sin permiso o alerta ya reconocida). */
  onReconocer: (() => void) | null
  reconociendo: boolean
}

export function TarjetaAlerta({ alerta, placa, onReconocer, reconociendo }: Props) {
  const abierta = alerta.status === 'ACTIVE'
  const tono = tonoSeveridad(alerta.severity)
  return (
    <li className={`alerta is-${tono}${abierta ? ' alerta--abierta' : ''}`}>
      <span
        className={`alerta__marca${abierta ? '' : ' alerta__marca--hueca'}`}
        aria-hidden="true"
      />
      <div>
        <div className="alerta__linea">
          <span className="alerta__tipo">
            {etiquetaTipoAlerta(alerta.type)}
            {alerta.ruleName && ` · ${alerta.ruleName}`}
          </span>
          <time className="alerta__hora num" dateTime={alerta.triggeredAt ?? undefined}>
            {hora(alerta.triggeredAt)}
          </time>
        </div>
        <p className="alerta__detalle">
          <Link to={`/vehiculos/${alerta.vehicleId}`} className="mono">
            {placa ?? alerta.vehicleId}
          </Link>
          {' · '}
          {etiquetaEstadoAlerta(alerta.status)}
        </p>
        <div className="alerta__pie">
          <span className={`a-sev lv${nivelSeveridad(alerta.severity)}`}>
            <span className="bars" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            {etiquetaSeveridad(alerta.severity)}
          </span>
          {onReconocer && (
            <button
              type="button"
              className="a-btn a-btn--secondary a-btn--sm"
              disabled={reconociendo}
              onClick={onReconocer}
            >
              <span className="i i-check" aria-hidden="true" />
              Reconocer
            </button>
          )}
        </div>
      </div>
    </li>
  )
}
