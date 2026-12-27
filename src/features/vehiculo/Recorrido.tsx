import { useState } from 'react'
import { Fallo } from './Fallo'
import { Seccion } from './Seccion'
import { TrackMap } from './TrackMap'
import { useVehicleTrack } from './vehiculoApi'

const RANGOS = [
  { horas: 1, etiqueta: 'Última hora' },
  { horas: 2, etiqueta: '2 horas' },
  { horas: 24, etiqueta: '24 horas' },
]

export function Recorrido({ id }: { id: string }) {
  const [rango, setRango] = useState(() => ({ horas: 2, hasta: new Date() }))
  const track = useVehicleTrack(id, rango)
  return (
    <Seccion titulo="Recorrido">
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
      {track.isError && <Fallo que="el recorrido" onReintentar={() => void track.refetch()} />}
      {track.data && (
        <>
          {track.data.points.length === 0 && (
            <p className="muted">No hay posiciones en este periodo.</p>
          )}
          {track.data.truncated && (
            <p role="status" className="muted">
              Se muestra un recorrido resumido para que el mapa cargue rápido.
            </p>
          )}
          <div className="ficha__mapa">
            <TrackMap points={track.data.points} />
          </div>
        </>
      )}
    </Seccion>
  )
}
