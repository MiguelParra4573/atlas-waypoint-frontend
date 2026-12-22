import 'leaflet/dist/leaflet.css'
import { CircleMarker, MapContainer, TileLayer, Tooltip } from 'react-leaflet'
import { COLOR_POR_ESTADO } from './listaFlota'
import type { VehiculoEnVivo } from './types'

const BOGOTA: [number, number] = [4.711, -74.0721]

interface Props {
  vehiculos: VehiculoEnVivo[]
  onSeleccionar: (id: string) => void
}

export function FlotaMapa({ vehiculos, onSeleccionar }: Props) {
  return (
    <MapContainer center={BOGOTA} zoom={12} style={{ height: '100%', width: '100%' }}>
      <TileLayer
        attribution="&copy; OpenStreetMap"
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {vehiculos.map((v) => (
        <CircleMarker
          key={v.id}
          center={[v.lat, v.lon]}
          radius={8}
          pathOptions={{ color: COLOR_POR_ESTADO[v.status], fillOpacity: 0.85 }}
          eventHandlers={{ click: () => onSeleccionar(v.id) }}
        >
          <Tooltip>{v.plate}</Tooltip>
        </CircleMarker>
      ))}
    </MapContainer>
  )
}
