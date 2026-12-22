import 'leaflet/dist/leaflet.css'
import { Circle, MapContainer, TileLayer, Tooltip, useMapEvents } from 'react-leaflet'
import { QUITO } from '../../../shared/geo'
import type { PuntoDeEntrega } from './puntosApi'

interface Props {
  puntos: PuntoDeEntrega[]
  /** Ubicación elegida en el formulario: se dibuja con otro color. */
  elegido?: { lat: number; lon: number; radiusM: number } | null
  /** Si se pasa, el mapa pasa a ser un selector: cada clic entrega la coordenada. */
  onElegir?: (lat: number, lon: number) => void
  alto?: number
}

function Selector({ onElegir }: { onElegir: (lat: number, lon: number) => void }) {
  useMapEvents({ click: (e) => onElegir(e.latlng.lat, e.latlng.lng) })
  return null
}

/** Mapa de Quito con un círculo por punto, con su radio real en metros. */
export function MapaPuntos({ puntos, elegido, onElegir, alto = 420 }: Props) {
  return (
    <MapContainer center={QUITO} zoom={12} style={{ height: alto, width: '100%' }}>
      <TileLayer
        attribution="&copy; OpenStreetMap"
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {puntos.map((p) => (
        <Circle key={p.id} center={[p.lat, p.lon]} radius={p.radiusM}>
          <Tooltip>{p.name}</Tooltip>
        </Circle>
      ))}
      {elegido && (
        <Circle
          center={[elegido.lat, elegido.lon]}
          radius={elegido.radiusM}
          pathOptions={{ color: '#c2410c', dashArray: '4' }}
        />
      )}
      {onElegir && <Selector onElegir={onElegir} />}
    </MapContainer>
  )
}
