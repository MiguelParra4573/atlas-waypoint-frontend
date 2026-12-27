import 'leaflet/dist/leaflet.css'
import { Circle, MapContainer, Tooltip, useMapEvents } from 'react-leaflet'
import { CapaBase } from '../../../shared/mapa/CapaBase'
import { QUITO } from '../../../shared/geo'
import { SenalDeLugar } from '../lugares/SenalDeLugar'
import type { LugarElegido } from '../lugares/useLugarElegido'
import type { PuntoDeEntrega } from './puntosApi'

interface Props {
  puntos: PuntoDeEntrega[]
  /** Ubicación elegida en el formulario: se dibuja con otro color. */
  elegido?: { lat: number; lon: number; radiusM: number } | null
  /** Si se pasa, el mapa pasa a ser un selector: cada clic entrega la coordenada. */
  onElegir?: (lat: number, lon: number) => void
  /** Si se pasa, cada círculo se puede elegir con un clic; el elegido se pinta más grueso. */
  onSeleccionar?: (id: string) => void
  seleccionadoId?: string | null
  alto?: number
  /** Dónde abre el mapa; solo cuenta al montarlo, después lo mueve quien lo usa. */
  centro?: [number, number] | undefined
  /** El lugar buscado: el mapa se acerca y lo señala, sin marcar nada. */
  buscado?: LugarElegido | null | undefined
}

function Selector({ onElegir }: { onElegir: (lat: number, lon: number) => void }) {
  useMapEvents({ click: (e) => onElegir(e.latlng.lat, e.latlng.lng) })
  return null
}

/** Con algo ya guardado se abre de cerca; sin nada, la ciudad entera. */
const ZOOM_CIUDAD = 12
const ZOOM_GUARDADO = 16

/** Mapa de Quito con un círculo por punto, con su radio real en metros. */
export function MapaPuntos({
  puntos,
  elegido,
  onElegir,
  onSeleccionar,
  seleccionadoId,
  alto = 420,
  centro,
  buscado,
}: Props) {
  return (
    // Leaflet usa capas de hasta 1000: sin aislarlas, el mapa taparía las ventanas.
    <MapContainer
      center={centro ?? QUITO}
      zoom={centro ? ZOOM_GUARDADO : ZOOM_CIUDAD}
      style={{ height: alto, width: '100%', isolation: 'isolate' }}
    >
      <CapaBase />
      {puntos.map((p) => (
        <Circle
          key={p.id}
          center={[p.lat, p.lon]}
          radius={p.radiusM}
          pathOptions={{ weight: p.id === seleccionadoId ? 6 : 3 }}
          {...(onSeleccionar && { eventHandlers: { click: () => onSeleccionar(p.id) } })}
        >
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
      {buscado && <SenalDeLugar elegido={buscado} />}
    </MapContainer>
  )
}
