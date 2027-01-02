import 'leaflet/dist/leaflet.css'
import { divIcon } from 'leaflet'
import { useEffect, useMemo, useRef } from 'react'
import { MapContainer, Marker, Polyline, Tooltip, useMap } from 'react-leaflet'
import { CapaBase } from '../../../shared/mapa/CapaBase'
import type { Jornada, Parada } from '../types'
import { decodificarPolilinea, type Punto } from './polilinea'

const TRAZO = { color: '#1d4ed8', weight: 5 }
const REGRESO = { color: '#c2410c', weight: 4, dashArray: '8 10' }
const OPACIDAD_VIEJO = 0.3

function icono(contenido: string | HTMLElement, clase: string, lado: number) {
  return divIcon({
    html: contenido,
    className: `jornada__pin ${clase}`,
    iconSize: [lado, lado],
  })
}

/** La letra va como texto, nunca como HTML. */
function letraDentro(letra: string) {
  const span = document.createElement('span')
  span.textContent = letra
  return span
}

const ICONO_CENTRO = icono(
  '<span class="i i-20 i-warehouse" aria-hidden="true"></span>',
  'jornada__pin--centro',
  34,
)

function MarcaDeParada({
  parada: p,
  elegida,
  onElegir,
}: {
  parada: Parada
  elegida: boolean
  onElegir: (id: string) => void
}) {
  const marca = useMemo(
    () => icono(letraDentro(p.letter), elegida ? 'jornada__pin--elegido' : '', elegida ? 36 : 28),
    [p.letter, elegida],
  )
  const manejadores = useMemo(() => ({ click: () => onElegir(p.id) }), [onElegir, p.id])
  return (
    <Marker
      position={[p.lat, p.lon]}
      icon={marca}
      title={`Parada ${p.letter}: ${p.address}`}
      zIndexOffset={elegida ? 1000 : 0}
      eventHandlers={manejadores}
    >
      <Tooltip direction="top" offset={[0, -14]}>
        {p.letter} · {p.address}
      </Tooltip>
    </Marker>
  )
}

/** Encuadra al abrir y cuando entran o salen paradas; nunca mientras se usa. */
function Encuadre({ puntos, paradas }: { puntos: Punto[]; paradas: string }) {
  const mapa = useMap()
  const encuadradas = useRef<string | null>(null)
  useEffect(() => {
    if (encuadradas.current === paradas) return
    encuadradas.current = paradas
    mapa.fitBounds(puntos, { padding: [32, 32], maxZoom: 16 })
  }, [mapa, puntos, paradas])
  return null
}

interface Props {
  centro: Jornada['center']
  paradas: Parada[]
  regreso: string | null | undefined
  elegida: string | null
  /** El orden cambió y el trazo todavía es el anterior. */
  recalculando: boolean
  onElegir: (id: string) => void
}

/** El centro, las paradas con su letra y el trazo por las calles. Sin trazo, solo los puntos. */
export function MapaDeRuta({ centro, paradas, regreso, elegida, recalculando, onElegir }: Props) {
  const conTrazo = paradas.every((p) => p.legPolyline) && Boolean(regreso)
  // Cada tramo es su propia línea: con el orden recién cambiado, unirlos dibujaría rectas.
  const ida = useMemo(
    () => (conTrazo ? paradas.map((p) => decodificarPolilinea(p.legPolyline ?? '')) : []),
    [conTrazo, paradas],
  )
  const vuelta = useMemo(
    () => (conTrazo ? decodificarPolilinea(regreso ?? '') : []),
    [conTrazo, regreso],
  )
  const puntos = useMemo<Punto[]>(
    () => [
      [centro.lat, centro.lon],
      ...paradas.map((p): Punto => [p.lat, p.lon]),
      ...ida.flat(),
      ...vuelta,
    ],
    [centro, paradas, ida, vuelta],
  )
  const cuales = paradas
    .map((p) => p.id)
    .toSorted()
    .join()
  const opacidad = recalculando ? OPACIDAD_VIEJO : 0.85

  return (
    <figure className="jornada__mapa" aria-label="Mapa de la ruta">
      <MapContainer
        center={[centro.lat, centro.lon]}
        zoom={13}
        style={{ height: '100%', width: '100%', isolation: 'isolate' }}
      >
        <CapaBase />
        {ida.length > 0 && (
          <Polyline positions={ida} pathOptions={{ ...TRAZO, opacity: opacidad }} />
        )}
        {vuelta.length > 1 && (
          <Polyline positions={vuelta} pathOptions={{ ...REGRESO, opacity: opacidad }} />
        )}
        <Marker
          position={[centro.lat, centro.lon]}
          icon={ICONO_CENTRO}
          title={`Centro de distribución: ${centro.name}`}
        >
          <Tooltip direction="top" offset={[0, -16]}>
            {centro.name}
          </Tooltip>
        </Marker>
        {paradas.map((p) => (
          <MarcaDeParada key={p.id} parada={p} elegida={p.id === elegida} onElegir={onElegir} />
        ))}
        <Encuadre puntos={puntos} paradas={cuales} />
      </MapContainer>
      <figcaption className="muted">
        {conTrazo ? (
          <>
            <span className="jornada__leyenda" aria-hidden="true" /> Ida (línea continua)
            <span className="jornada__leyenda jornada__leyenda--regreso" aria-hidden="true" />{' '}
            Regreso (línea discontinua)
          </>
        ) : (
          'Sin trazo por las calles: se ven solo los puntos.'
        )}
      </figcaption>
    </figure>
  )
}
