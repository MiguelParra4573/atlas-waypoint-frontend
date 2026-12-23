import 'leaflet/dist/leaflet.css'
import { CircleMarker, MapContainer, Tooltip, ZoomControl } from 'react-leaflet'
import { CapaBase } from '../../shared/mapa/CapaBase'
import { QUITO } from '../../shared/geo'
import { estiloMarcador, tieneSenal } from './listaFlota'
import type { VehiculoEnVivo } from './types'

interface Props {
  vehiculos: VehiculoEnVivo[]
  ahora: number
  onSeleccionar: (id: string) => void
}

export function FlotaMapa({ vehiculos, ahora, onSeleccionar }: Props) {
  return (
    <MapContainer
      center={QUITO}
      zoom={12}
      zoomControl={false}
      style={{ height: '100%', width: '100%' }}
    >
      <CapaBase />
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
