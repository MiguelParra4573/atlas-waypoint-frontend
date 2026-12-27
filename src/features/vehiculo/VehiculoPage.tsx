import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { esApiError } from '../../shared/api/problem'
import {
  etiquetaEstadoAlerta,
  etiquetaEstadoEntrega,
  etiquetaEstadoVehiculo,
  etiquetaSeveridad,
  etiquetaTipoAlerta,
  nivelSeveridad,
  tonoEstadoVehiculo,
  tonoSeveridad,
} from '../../shared/ui/etiquetas'
import { haceCuanto } from '../flota/listaFlota'
import { useAhora } from '../flota/useAhora'
import { rumboCardinal } from './rumbo'
import { TrackMap } from './TrackMap'
import {
  useVehicleAlerts,
  useVehicleDetail,
  useVehicleTrack,
  type VehicleAlert,
  type VehicleDetail,
} from './vehiculoApi'
import './vehiculo.css'
import { fechaHoraLarga } from '../../shared/tiempo'

const RANGOS = [
  { horas: 1, etiqueta: 'Última hora' },
  { horas: 2, etiqueta: '2 horas' },
  { horas: 24, etiqueta: '24 horas' },
]

const fecha = fechaHoraLarga

function Marcas() {
  return (
    <>
      <span className="corner tl" aria-hidden="true" />
      <span className="corner tr" aria-hidden="true" />
      <span className="corner bl" aria-hidden="true" />
      <span className="corner br" aria-hidden="true" />
    </>
  )
}

function Metrica({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="a-metric">
      <span className="a-cap">{titulo}</span>
      <span className="v num">{valor}</span>
    </div>
  )
}

function Cabecera({ v }: { v: VehicleDetail }) {
  return (
    <header>
      <nav className="ficha__migas" aria-label="Ruta de navegación">
        <Link to="/flota">Torre de control</Link> / Vehículos / {v.plate}
      </nav>
      <div className="ficha__titulo">
        <h1 className="ficha__placa mono">{v.plate}</h1>
        <span className={`a-badge is-${tonoEstadoVehiculo(v.status)}`}>
          {etiquetaEstadoVehiculo(v.status)}
        </span>
      </div>
      <p className="ficha__tipo">{v.type}</p>
    </header>
  )
}

function Resumen({ v }: { v: VehicleDetail }) {
  return (
    <section className="ficha__tarjeta a-bp" aria-label="Resumen">
      <Marcas />
      <h2 className="a-h2">Resumen</h2>
      <dl className="a-kv">
        <dt>Tipo</dt>
        <dd>{v.type}</dd>
        <dt>Estado</dt>
        <dd>{etiquetaEstadoVehiculo(v.status)}</dd>
        <dt>Última posición</dt>
        <dd>
          {v.lat !== null && v.lon !== null
            ? `${v.lat}, ${v.lon} (${fecha(v.lastPositionAt)})`
            : 'Sin telemetría'}
        </dd>
        {v.deliveryId && (
          <>
            <dt>Entrega actual</dt>
            <dd>{v.deliveryStatus ? etiquetaEstadoEntrega(v.deliveryStatus) : 'En curso'}</dd>
          </>
        )}
        {v.driverName && (
          <>
            <dt>Conductor</dt>
            <dd>{v.driverName}</dd>
          </>
        )}
      </dl>
    </section>
  )
}

function Recorrido({ id }: { id: string }) {
  const [rango, setRango] = useState(() => ({ horas: 2, hasta: new Date() }))
  const track = useVehicleTrack(id, rango)
  return (
    <section className="ficha__tarjeta a-bp" aria-label="Recorrido">
      <Marcas />
      <h2 className="a-h2">Recorrido</h2>
      <label className="ficha__rango">
        <span className="a-label">Rango</span>
        <select
          className="a-input"
          value={rango.horas}
          onChange={(e) => setRango({ horas: Number(e.target.value), hasta: new Date() })}
        >
          {RANGOS.map((r) => (
            <option key={r.horas} value={r.horas}>
              {r.etiqueta}
            </option>
          ))}
        </select>
      </label>
      {track.isPending && <p role="status">Cargando recorrido…</p>}
      {track.isError && <p role="alert">{track.error.message}</p>}
      {track.data && (
        <>
          {track.data.points.length === 0 && <p className="muted">Sin telemetría en el rango.</p>}
          {track.data.truncated && (
            <p role="status" className="muted">
              Recorrido simplificado: {track.data.points.length} de {track.data.originalPoints}{' '}
              puntos
            </p>
          )}
          <div className="ficha__mapa">
            <TrackMap points={track.data.points} />
          </div>
        </>
      )}
    </section>
  )
}

function Alertas({ id }: { id: string }) {
  const alertas = useVehicleAlerts(id)
  return (
    <section className="ficha__tarjeta a-bp" aria-label="Alertas del vehículo">
      <Marcas />
      <h2 className="a-h2">Alertas</h2>
      {alertas.isPending && <p role="status">Cargando alertas…</p>}
      {alertas.isError && <p role="alert">{alertas.error.message}</p>}
      {alertas.data?.length === 0 && <p className="muted">Sin alertas.</p>}
      {alertas.data && alertas.data.length > 0 && (
        <ul className="ficha__alertas">
          {alertas.data.map((a: VehicleAlert) => (
            <li key={a.id} className={`is-${tonoSeveridad(a.severity)}`}>
              <span className="tipo">
                {etiquetaTipoAlerta(a.type)}
                {a.ruleName && ` · ${a.ruleName}`}
              </span>
              <span className={`a-sev lv${nivelSeveridad(a.severity)}`}>
                <span className="bars" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                {etiquetaSeveridad(a.severity)}
              </span>
              <span className="muted">{etiquetaEstadoAlerta(a.status)}</span>
              <time className="muted num" dateTime={a.triggeredAt}>
                {fecha(a.triggeredAt)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function VehiculoPage() {
  const { id = '' } = useParams()
  const detalle = useVehicleDetail(id)
  const ahora = useAhora()

  if (detalle.isPending)
    return (
      <p role="status" className="pagina">
        Cargando vehículo…
      </p>
    )
  if (detalle.isError) {
    return (
      <p role="alert" className="pagina">
        {esApiError(detalle.error) && detalle.error.status === 404
          ? 'Vehículo no encontrado'
          : detalle.error.message}
      </p>
    )
  }
  const v = detalle.data
  return (
    <div className="pagina ficha">
      <Cabecera v={v} />
      <div className="ficha__metricas">
        <Metrica titulo="Velocidad" valor={v.speedKmh !== null ? `${v.speedKmh} km/h` : '—'} />
        <Metrica titulo="Rumbo" valor={rumboCardinal(v.headingDeg)} />
        <Metrica
          titulo="Señal"
          valor={v.lastPositionAt ? haceCuanto(v.lastPositionAt, ahora) : '—'}
        />
        <Metrica titulo="Carga máx." valor={v.capacityKg !== null ? `${v.capacityKg} kg` : '—'} />
      </div>
      <div className="ficha__rejilla">
        <Resumen v={v} />
        <Recorrido id={id} />
      </div>
      <Alertas id={id} />
    </div>
  )
}
