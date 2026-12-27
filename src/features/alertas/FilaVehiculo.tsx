import { duracionEnMinutos, fechaHora } from '../../shared/tiempo'
import { Boton } from '../../shared/ui/Boton'
import { EnlaceInterno } from '../../shared/ui/EnlaceInterno'
import { etiquetaEstadoAlerta, tonoSeveridad } from '../../shared/ui/etiquetas'
import { Severidad } from '../../shared/ui/Severidad'
import { rutaEnMapa } from '../flota/enlaceMapa'
import { haceCuanto } from '../flota/listaFlota'
import type { Alert, VehiculoEnBandeja } from './alertasApi'
import { sinReconocer } from './alertasQueries'
import { explicarAlerta, tituloDeAlerta } from './explicarAlerta'
import { porGravedad } from './porGravedad'

function llevaAbierta(desde: string | null, ahora: number): string | null {
  const ms = ahora - Date.parse(desde ?? '')
  if (Number.isNaN(ms)) return null
  return `Lleva ${ms < 60_000 ? 'menos de 1 min' : duracionEnMinutos(ms / 60_000)} abierta`
}

interface Acciones {
  /** Sin permiso no hay casillas ni botones de reconocer. */
  puedeReconocer: boolean
  /** Se está reconociendo, o lo que se ve es de la página anterior. */
  bloqueado: boolean
  /** `boton` es el pulsado, para saber a dónde llevar el foco cuando desaparezca. */
  onReconocer: (ids: string[], boton: HTMLElement) => void
}

function Detalle({
  alerta,
  placa,
  ahora,
  puedeReconocer,
  bloqueado,
  onReconocer,
}: Acciones & { alerta: Alert; placa: string; ahora: number }) {
  const titulo = tituloDeAlerta(alerta)
  const lleva = llevaAbierta(alerta.triggeredAt, ahora)
  return (
    <li
      className={`bandeja__alerta is-${tonoSeveridad(alerta.severity)}`}
      data-foco="alerta"
      tabIndex={-1}
    >
      <div className="bandeja__alerta-cab">
        <h3>{titulo}</h3>
        <Severidad valor={alerta.severity} />
        <span className={`a-badge ${alerta.status === 'ACTIVE' ? 'is-in' : 'is-ne'}`}>
          {etiquetaEstadoAlerta(alerta.status)}
        </span>
      </div>
      <p>{explicarAlerta(alerta, ahora)}</p>
      <p className="muted num">
        <time dateTime={alerta.triggeredAt ?? undefined}>{fechaHora(alerta.triggeredAt)}</time>
        {lleva && ` · ${lleva}`}
      </p>
      {puedeReconocer && alerta.status === 'ACTIVE' && (
        <Boton
          icono="confirmar"
          tamano="sm"
          className="bandeja__reconocer"
          aria-label={`Reconocer ${titulo} de ${placa}`}
          disabled={bloqueado}
          onClick={(e) => onReconocer([alerta.id], e.currentTarget)}
        >
          Reconocer
        </Boton>
      )}
    </li>
  )
}

interface Props extends Acciones {
  vehiculo: VehiculoEnBandeja
  ahora: number
  /** Acaba de aparecer en la lista. */
  nueva: boolean
  /** Con filtro de tipo, gravedad o estado solo se ven parte de sus alertas. */
  filtrada: boolean
  abierta: boolean
  onAlternar: () => void
  seleccionada: boolean
  onSeleccionar: (marcada: boolean) => void
}

/** Un vehículo de la bandeja: contraída resume, desplegada lista cada alerta. */
export function FilaVehiculo({
  vehiculo,
  ahora,
  nueva,
  filtrada,
  abierta,
  onAlternar,
  seleccionada,
  onSeleccionar,
  ...acciones
}: Props) {
  const { puedeReconocer, bloqueado, onReconocer } = acciones
  const { plate: placa, openCount, unacknowledgedCount } = vehiculo
  const alertas = [...vehiculo.alerts].sort(porGravedad)
  const principal = alertas[0]
  const pendientes = sinReconocer(vehiculo)
  const idDetalle = `bandeja-${vehiculo.vehicleId}`

  return (
    <li
      className={`bandeja__vehiculo is-${tonoSeveridad(vehiculo.maxSeverity)}${nueva ? ' fila-nueva' : ''}`}
      data-foco="bloque"
    >
      <div className="bandeja__fila">
        {puedeReconocer && (
          <label className="bandeja__casilla">
            <input
              type="checkbox"
              aria-label={`Seleccionar ${placa}`}
              checked={seleccionada}
              disabled={bloqueado || pendientes.length === 0}
              onChange={(e) => onSeleccionar(e.target.checked)}
            />
          </label>
        )}
        <button
          type="button"
          className="bandeja__resumen"
          data-foco="titulo"
          aria-expanded={abierta}
          aria-controls={idDetalle}
          onClick={onAlternar}
        >
          <span className="i i-right bandeja__flecha" aria-hidden="true" />
          <span className="a-placa">{placa}</span>
          <span className="bandeja__gravedad">
            <Severidad valor={vehiculo.maxSeverity} />
          </span>
          <span className="bandeja__frase">
            {principal ? explicarAlerta(principal, ahora) : 'Alertas abiertas'}
            {openCount > 1 && <strong> y {openCount - 1} más</strong>}
          </span>
          <span className="bandeja__cuenta num">
            {unacknowledgedCount > 0 ? (
              <strong>{unacknowledgedCount} sin reconocer</strong>
            ) : (
              <span className="muted">
                {/* Filtrando no se puede afirmar nada de las que no se ven. */}
                {!filtrada
                  ? 'Todo reconocido'
                  : openCount === 1
                    ? '1 reconocida'
                    : `${openCount} reconocidas`}
              </span>
            )}
          </span>
          <span className="bandeja__desde muted">
            <span>Desde {haceCuanto(principal?.triggeredAt ?? '', ahora, 'sin fecha')}</span>
            {vehiculo.driverName && <span>{vehiculo.driverName}</span>}
          </span>
        </button>
        <EnlaceInterno
          a={rutaEnMapa(vehiculo.vehicleId, principal?.id)}
          icono="verEnMapa"
          tamano="sm"
          className="bandeja__mapa"
          aria-label={`Ver ${placa} en el mapa`}
        >
          Ver en el mapa
        </EnlaceInterno>
      </div>
      <div id={idDetalle} className="bandeja__detalle" hidden={!abierta}>
        {abierta && (
          <>
            {puedeReconocer && pendientes.length > 1 && (
              <Boton
                icono="confirmar"
                tamano="sm"
                className="bandeja__reconocer"
                disabled={bloqueado}
                onClick={(e) => onReconocer(pendientes, e.currentTarget)}
              >
                Reconocer las {pendientes.length} de {placa}
              </Boton>
            )}
            <ul aria-label={`Alertas de ${placa}`}>
              {alertas.map((a) => (
                <Detalle key={a.id} alerta={a} placa={placa} ahora={ahora} {...acciones} />
              ))}
            </ul>
          </>
        )}
      </div>
    </li>
  )
}
