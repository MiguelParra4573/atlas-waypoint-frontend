import { Boton } from '../../shared/ui/Boton'
import { tonoSeveridad } from '../../shared/ui/etiquetas'
import { Severidad } from '../../shared/ui/Severidad'
import { aVehicleAlert } from '../flota/eventosCache'
import { haceCuanto } from '../flota/listaFlota'
import { useSeleccionStore } from '../flota/seleccionStore'
import { explicarAlerta } from './explicarAlerta'
import type { AlertaOperativa, ResumenOperativo } from './operativas'
import './alertas.css'

function Item({ alerta, placa, ahora }: AlertaOperativa & { ahora: number }) {
  const elegida = useSeleccionStore((s) => s.fijado?.alerta?.id === alerta.id)
  const senalar = useSeleccionStore((s) => s.senalar)
  const ubicar = useSeleccionStore((s) => s.ubicar)
  const regla = alerta.ruleName && alerta.ruleName !== alerta.zoneName ? alerta.ruleName : null
  return (
    <li>
      <button
        type="button"
        className={`op__item is-${tonoSeveridad(alerta.severity)}`}
        aria-current={elegida || undefined}
        onClick={() => ubicar(alerta.vehicleId, aVehicleAlert(alerta))}
        onMouseEnter={() => senalar(alerta.vehicleId)}
        onMouseLeave={() => senalar(null)}
        onFocus={() => senalar(alerta.vehicleId)}
        onBlur={() => senalar(null)}
      >
        <span className="op__linea">
          <span className="a-placa">{placa}</span>
          <Severidad valor={alerta.severity} />
        </span>
        <span>
          {explicarAlerta(alerta)}
          {regla && ` · Regla «${regla}»`}
          {' · '}
          <span className="muted">{haceCuanto(alerta.triggeredAt ?? '', ahora, 'sin fecha')}</span>
        </span>
      </button>
    </li>
  )
}

interface Props {
  /** `null` mientras no hay respuesta. */
  resumen: ResumenOperativo | null
  error: Error | null
  /** Cuántas alertas abiertas se pudieron mirar, si no fueron todas. */
  soloRecientes: number | null
  ahora: number
  contraido: boolean
  onAlternar: () => void
}

/** Panel de la torre: lo que está sin atender, y pulsarlo lleva al vehículo en el mapa. */
export function AlertasOperativas({
  resumen,
  error,
  soloRecientes,
  ahora,
  contraido,
  onAlternar,
}: Props) {
  const pendientes = resumen?.pendientes ?? []
  return (
    <section
      className={`alertas op${contraido ? ' op--contraido' : ''}`}
      aria-label="Alertas operativas"
    >
      <header className="op__cab">
        <h2 className="a-h2">Alertas operativas</h2>
        {contraido && resumen && (
          <span className="alertas__cuenta num">
            {pendientes.length}
            <span className="sr"> sin reconocer</span>
          </span>
        )}
        <Boton
          icono={contraido ? 'abrirPanel' : 'contraerPanel'}
          className="op__plegar"
          aria-label={contraido ? 'Mostrar alertas' : 'Ocultar alertas'}
          aria-expanded={!contraido}
          onClick={onAlternar}
        />
      </header>
      {!contraido && (
        <>
          <div className="alertas__aviso">
            {!resumen && !error && <p className="muted">Cargando alertas…</p>}
            {error && <p role="alert">{error.message}</p>}
            {resumen && pendientes.length === 0 && (
              <p className="muted">No hay alertas sin reconocer.</p>
            )}
          </div>
          {pendientes.length > 0 && (
            <ul className="alertas__lista">
              {pendientes.map((p) => (
                <Item key={p.alerta.id} {...p} ahora={ahora} />
              ))}
            </ul>
          )}
          {soloRecientes !== null && (
            <p className="op__nota muted">
              Aquí se revisan las {soloRecientes} alertas abiertas más recientes; las anteriores
              están en la pantalla Alertas.
            </p>
          )}
          {resumen && resumen.sinPosicion > 0 && (
            <p className="op__nota muted">
              Además hay {resumen.sinPosicion} de vehículos sin posición en el mapa: revísalas en la
              pantalla Alertas.
            </p>
          )}
        </>
      )}
    </section>
  )
}
