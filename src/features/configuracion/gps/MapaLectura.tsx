import 'leaflet/dist/leaflet.css'
import { CircleMarker, MapContainer } from 'react-leaflet'
import { CapaBase } from '../../../shared/mapa/CapaBase'

/** Mapa pequeño con el punto recibido. */
export function MapaLectura({ lat, lon }: { lat: number; lon: number }) {
  return (
    <div role="group" aria-label="Mapa con la ubicación recibida">
      <MapContainer
        key={`${lat},${lon}`}
        center={[lat, lon]}
        zoom={15}
        style={{ height: 200, isolation: 'isolate' }}
      >
        <CapaBase />
        <CircleMarker center={[lat, lon]} radius={8} />
      </MapContainer>
    </div>
  )
}
