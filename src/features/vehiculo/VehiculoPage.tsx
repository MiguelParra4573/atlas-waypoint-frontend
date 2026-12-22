import { useState } from 'react'
import { useParams } from 'react-router'
import { esApiError } from '../../shared/api/problem'
import { TrackMap } from './TrackMap'
import {
  useVehicleAlerts,
  useVehicleDetail,
  useVehicleTrack,
  type VehicleAlert,
  type VehicleDetail,
} from './vehiculoApi'

const RANGOS = [
  { horas: 1, etiqueta: 'Última hora' },
  { horas: 2, etiqueta: '2 horas' },
  { horas: 24, etiqueta: '24 horas' },
]

const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleString('es-CO') : '—')

function Cabecera({ v }: { v: VehicleDetail }) {
  return (
    <section aria-label="Resumen">
      <h1>{v.plate}</h1>
      <dl>
        <dt>Tipo</dt>
        <dd>{v.type}</dd>
        <dt>Estado</dt>
        <dd>{v.status}</dd>
        <dt>Última posición</dt>
        <dd>
          {v.lat !== null && v.lon !== null
            ? `${v.lat}, ${v.lon} (${fecha(v.lastPositionAt)})`
            : 'Sin telemetría'}
        </dd>
        <dt>Velocidad</dt>
        <dd>{v.speedKmh !== null ? `${v.speedKmh} km/h` : '—'}</dd>
        {v.deliveryId && (
          <>
            <dt>Entrega actual</dt>
            <dd>{v.deliveryStatus ?? v.deliveryId}</dd>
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
    <section aria-label="Recorrido">
      <h2>Recorrido</h2>
      <label>
        Rango{' '}
        <select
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
          {track.data.points.length === 0 && <p>Sin telemetría en el rango.</p>}
          <TrackMap points={track.data.points} />
        </>
      )}
    </section>
  )
}

function Alertas({ id }: { id: string }) {
  const alertas = useVehicleAlerts(id)
  return (
    <section aria-label="Alertas del vehículo">
      <h2>Alertas</h2>
      {alertas.isPending && <p role="status">Cargando alertas…</p>}
      {alertas.isError && <p role="alert">{alertas.error.message}</p>}
      {alertas.data?.length === 0 && <p>Sin alertas.</p>}
      {alertas.data && alertas.data.length > 0 && (
        <ul>
          {alertas.data.map((a: VehicleAlert) => (
            <li key={a.id}>
              {a.type} · {a.severity} · {a.status} · {fecha(a.triggeredAt)}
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

  if (detalle.isPending) return <p role="status">Cargando vehículo…</p>
  if (detalle.isError) {
    return esApiError(detalle.error) && detalle.error.status === 404 ? (
      <p role="alert">Vehículo no encontrado</p>
    ) : (
      <p role="alert">{detalle.error.message}</p>
    )
  }
  return (
    <>
      <Cabecera v={detalle.data} />
      <Recorrido id={id} />
      <Alertas id={id} />
    </>
  )
}
