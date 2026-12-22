import 'leaflet/dist/leaflet.css'
import { CircleMarker, MapContainer, TileLayer, Tooltip, ZoomControl } from 'react-leaflet'
import { estiloMarcador, tieneSenal } from './listaFlota'
import type { VehiculoEnVivo } from './types'

const BOGOTA: [number, number] = [4.711, -74.0721]

interface Props {
  vehiculos: VehiculoEnVivo[]
  ahora: number
  onSeleccionar: (id: string) => void
}

export function FlotaMapa({ vehiculos, ahora, onSeleccionar }: Props) {
  return (
    <MapContainer
      center={BOGOTA}
      zoom={12}
      zoomControl={false}
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer
        attribution="&copy; OpenStreetMap"
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ZoomControl position="bottomright" />
      {vehiculos.map((v) => (
        <CircleMarker
          key={v.id}
          center={[v.lat, v.lon]}
          radius={7}
          pathOptions={estiloMarcador(v.status, tieneSenal(v, ahora))}
          eventHandlers={{ click: () => onSeleccionar(v.id) }}
        >
          <Tooltip>{v.plate}</Tooltip>
        </CircleMarker>
      ))}
    </MapContainer>
  )
}
