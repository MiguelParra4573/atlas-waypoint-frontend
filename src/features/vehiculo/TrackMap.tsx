import 'leaflet/dist/leaflet.css'
import { CircleMarker, MapContainer, Polyline } from 'react-leaflet'
import { CapaBase } from '../../shared/mapa/CapaBase'
import { QUITO } from '../../shared/geo'
import type { TrackPoint } from './vehiculoApi'

export function TrackMap({ points }: { points: TrackPoint[] }) {
  const linea = points.map((p): [number, number] => [p.lat, p.lon])
  const ultimo = linea.at(-1)
  return (
    <MapContainer
      key={ultimo?.join(',') ?? 'vacio'}
      center={ultimo ?? QUITO}
      zoom={ultimo ? 14 : 11}
      style={{ height: '100%', isolation: 'isolate' }}
    >
      <CapaBase />
      {linea.length > 1 && <Polyline positions={linea} />}
      {ultimo && <CircleMarker center={ultimo} radius={8} />}
    </MapContainer>
  )
}
