import 'leaflet/dist/leaflet.css'
import { divIcon, type LatLngBoundsExpression } from 'leaflet'
import { useEffect, useMemo } from 'react'
import {
  MapContainer,
  Marker,
  Polygon,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
  ZoomControl,
} from 'react-leaflet'
import { QUITO } from '../../../shared/geo'
import type { Vertice } from './editorPoligono'
import type { Geocerca } from './geocercasApi'

interface Props {
  geocercas: Geocerca[]
  seleccionadaId: string | null
  /** Geocerca que se está editando: se pinta el borrador en su lugar. */
  editadaId: string | null
  /** Hay un borrador (nueva o edición) y los clics del mapa lo alimentan. */
  dibujando: boolean
  vertices: Vertice[]
  cerrado: boolean
  onSeleccionar: (id: string) => void
  onClicMapa: (vertice: Vertice) => void
  onMoverVertice: (indice: number, vertice: Vertice) => void
  onEliminarVertice: (indice: number) => void
}

const ICONO_VERTICE = divIcon({ className: 'geo-vertice', iconSize: [14, 14] })

const ACTIVA = { color: '#3f6a95', fillColor: '#4c7baa', fillOpacity: 0.2, weight: 2 }
const INACTIVA = { color: '#737c88', fillColor: '#9ca4af', fillOpacity: 0.12, weight: 2 }
const BORRADOR = { color: '#b07612', fillColor: '#e3a935', fillOpacity: 0.2, weight: 3 }

const aPuntos = (vs: Vertice[]): [number, number][] => vs.map((v) => [v.lat, v.lon])

function EscuchaClics({ activo, onClic }: { activo: boolean; onClic: (v: Vertice) => void }) {
  useMapEvents({
    click: (e) => {
      if (activo) onClic({ lat: e.latlng.lat, lon: e.latlng.lng })
    },
  })
  return null
}

/** Encuadra la geocerca seleccionada al elegirla; no se mueve mientras se editan vértices. */
function Encuadre({ puntos }: { puntos: LatLngBoundsExpression | null }) {
  const mapa = useMap()
  useEffect(() => {
    if (puntos) mapa.fitBounds(puntos, { padding: [40, 40], maxZoom: 16 })
  }, [mapa, puntos])
  return null
}

export function GeocercasMapa({
  geocercas,
  seleccionadaId,
  editadaId,
  dibujando,
  vertices,
  cerrado,
  onSeleccionar,
  onClicMapa,
  onMoverVertice,
  onEliminarVertice,
}: Props) {
  const seleccionada = geocercas.find((g) => g.id === seleccionadaId)
  // Estable entre renders: el encuadre solo se repite al cambiar de selección.
  const encuadre = useMemo(
    () => (seleccionada && !dibujando ? aPuntos(seleccionada.polygon) : null),
    [seleccionada, dibujando],
  )
  return (
    <MapContainer
      center={QUITO}
      zoom={12}
      zoomControl={false}
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer
        attribution="&copy; OpenStreetMap"
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ZoomControl position="bottomright" />
      <EscuchaClics activo={dibujando} onClic={onClicMapa} />
      <Encuadre puntos={encuadre} />
      {geocercas
        .filter((g) => g.id !== editadaId)
        .map((g) => (
          <Polygon
            key={g.id}
            positions={aPuntos(g.polygon)}
            pathOptions={{
              ...(g.active ? ACTIVA : INACTIVA),
              ...(g.id === seleccionadaId && { weight: 4 }),
              ...(!g.active && { dashArray: '6 6' }),
            }}
            eventHandlers={{ click: () => !dibujando && onSeleccionar(g.id) }}
          >
            <Tooltip sticky>{g.name}</Tooltip>
          </Polygon>
        ))}
      {dibujando && vertices.length > 1 && !cerrado && (
        <Polyline positions={aPuntos(vertices)} pathOptions={BORRADOR} />
      )}
      {dibujando && vertices.length > 2 && cerrado && (
        <Polygon positions={aPuntos(vertices)} pathOptions={BORRADOR} />
      )}
      {dibujando &&
        vertices.map((v, i) => (
          <Marker
            key={`${v.lat},${v.lon}`}
            position={[v.lat, v.lon]}
            icon={ICONO_VERTICE}
            draggable
            eventHandlers={{
              dragend: (e) => {
                const punto = (
                  e.target as { getLatLng: () => { lat: number; lng: number } }
                ).getLatLng()
                onMoverVertice(i, { lat: punto.lat, lon: punto.lng })
              },
              click: () => onEliminarVertice(i),
            }}
          >
            <Tooltip>Vértice {i + 1}: clic para quitarlo, arrastra para moverlo</Tooltip>
          </Marker>
        ))}
    </MapContainer>
  )
}
