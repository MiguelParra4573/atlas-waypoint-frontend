import 'leaflet/dist/leaflet.css'
import { useEffect } from 'react'
import { CircleMarker, MapContainer, Tooltip, useMap, ZoomControl } from 'react-leaflet'
import { CapaBase } from '../../shared/mapa/CapaBase'
import { QUITO } from '../../shared/geo'
import { estiloMarcador, tieneSenal } from './listaFlota'
import type { VehiculoEnVivo } from './types'

interface Props {
  vehiculos: VehiculoEnVivo[]
  ahora: number
  onSeleccionar: (id: string) => void
}

/**
 * Leaflet solo se entera de los cambios de tamaño de la ventana; el hueco del mapa también cambia
 * cuando aparece o se despliega el resumen de pico y placa.
 */
function AjustarAlTamano() {
  const mapa = useMap()
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined
    const observador = new ResizeObserver(() => mapa.invalidateSize())
    observador.observe(mapa.getContainer())
    return () => observador.disconnect()
  }, [mapa])
  return null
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
      <AjustarAlTamano />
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
