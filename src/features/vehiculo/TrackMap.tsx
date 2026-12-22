import 'leaflet/dist/leaflet.css'
import { CircleMarker, MapContainer, Polyline, TileLayer } from 'react-leaflet'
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
      style={{ height: 360 }}
    >
      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {linea.length > 1 && <Polyline positions={linea} />}
      {ultimo && <CircleMarker center={ultimo} radius={8} />}
    </MapContainer>
  )
}
