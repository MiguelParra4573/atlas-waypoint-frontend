import { LayersControl, TileLayer } from 'react-leaflet'
import { proveedorMapa } from './proveedor'

/** Capa base del mapa según el proveedor configurado, con tráfico opcional conmutable. */
export function CapaBase() {
  const { base, trafico } = proveedorMapa
  const propiedades = (c: typeof base) => ({
    url: c.url,
    attribution: c.attribution,
    tileSize: c.tileSize,
    zoomOffset: c.zoomOffset,
    maxZoom: c.maxZoom,
  })
  if (!trafico) return <TileLayer {...propiedades(base)} />
  return (
    <LayersControl position="topright">
      <LayersControl.BaseLayer checked name="Mapa">
        <TileLayer {...propiedades(base)} />
      </LayersControl.BaseLayer>
      <LayersControl.Overlay checked name="Tráfico">
        <TileLayer {...propiedades(trafico)} />
      </LayersControl.Overlay>
    </LayersControl>
  )
}
