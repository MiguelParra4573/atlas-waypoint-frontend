import 'leaflet/dist/leaflet.css'
import { divIcon } from 'leaflet'
import { useMemo, useRef, useState } from 'react'
import { MapContainer, Marker, Polyline, TileLayer } from 'react-leaflet'
import { proveedorMapa } from '../../../shared/mapa/proveedor'
import { decodificarPolilinea, type Punto } from '../detalle/polilinea'
import type { Jornada } from '../types'

const HALO = { color: '#fff', weight: 7, opacity: 0.9 }
const IDA = { color: '#000', weight: 3.5, opacity: 1 }
const REGRESO = { color: '#000', weight: 2.5, opacity: 1, dashArray: '6 8' }

/** La letra va como texto, nunca como HTML. */
function marca(texto: string, clase = '') {
  const span = document.createElement('span')
  span.textContent = texto
  return divIcon({ html: span, className: `hoja__pin ${clase}`, iconSize: [26, 26] })
}

interface Props {
  jornada: Jornada
  /** Ya se esperó a las teselas todo lo que se iba a esperar. */
  vencida: boolean
  onCargado: () => void
}

/** El mapa como se imprime: quieto, sin controles y de tamaño fijo. */
export function HojaMapa({ jornada: j, vencida, onCargado }: Props) {
  const [cargado, setCargado] = useState(false)
  const [conFallos, setConFallos] = useState(false)
  const fallo = useRef(false)
  const { base } = proveedorMapa

  const conTrazo =
    j.stops.every((p) => p.legPolyline) && Boolean(j.route.returnPolyline) && j.stops.length > 0
  const ida = useMemo(
    () => (conTrazo ? j.stops.map((p) => decodificarPolilinea(p.legPolyline ?? '')) : []),
    [conTrazo, j.stops],
  )
  const vuelta = useMemo(
    () => (conTrazo ? decodificarPolilinea(j.route.returnPolyline ?? '') : []),
    [conTrazo, j.route.returnPolyline],
  )
  const puntos: Punto[] = [
    [j.center.lat, j.center.lon],
    ...j.stops.map((p): Punto => [p.lat, p.lon]),
    ...ida.flat(),
    ...vuelta,
  ]
  const manejadores = useMemo(
    () => ({
      load: () => {
        setCargado(true)
        setConFallos(fallo.current)
        onCargado()
      },
      tileerror: () => {
        fallo.current = true
      },
    }),
    [onCargado],
  )

  return (
    <figure className="hoja__figura" aria-label="Mapa de la ruta">
      <div className="hoja__mapa">
        <MapContainer
          bounds={puntos}
          boundsOptions={{ padding: [20, 20], maxZoom: 16 }}
          zoomSnap={0.5}
          zoomControl={false}
          dragging={false}
          touchZoom={false}
          scrollWheelZoom={false}
          doubleClickZoom={false}
          boxZoom={false}
          keyboard={false}
          fadeAnimation={false}
          zoomAnimation={false}
          style={{ height: '100%', width: '100%', isolation: 'isolate' }}
        >
          <TileLayer
            url={base.url}
            attribution={base.attribution}
            tileSize={base.tileSize}
            zoomOffset={base.zoomOffset}
            maxZoom={base.maxZoom}
            eventHandlers={manejadores}
          />
          {ida.length > 0 && <Polyline positions={[...ida, vuelta]} pathOptions={HALO} />}
          {ida.length > 0 && <Polyline positions={ida} pathOptions={IDA} />}
          {vuelta.length > 1 && <Polyline positions={vuelta} pathOptions={REGRESO} />}
          <Marker
            position={[j.center.lat, j.center.lon]}
            icon={marca('★', 'hoja__pin--centro')}
            title={`Centro de distribución: ${j.center.name}`}
            interactive={false}
            keyboard={false}
          />
          {j.stops.map((p) => (
            <Marker
              key={p.id}
              position={[p.lat, p.lon]}
              icon={marca(p.letter)}
              title={`Parada ${p.letter}: ${p.address}`}
              interactive={false}
              keyboard={false}
            />
          ))}
        </MapContainer>
      </div>
      <figcaption>
        ★ {j.center.name} (salida y regreso).{' '}
        {conTrazo ? (
          <>
            <span className="hoja__trazo" aria-hidden="true" /> Ida (línea continua){' '}
            <span className="hoja__trazo hoja__trazo--regreso" aria-hidden="true" /> Regreso (línea
            discontinua)
          </>
        ) : (
          'Sin trazo por las calles: se ven solo los puntos.'
        )}
        {(conFallos || (vencida && !cargado)) && (
          <strong className="hoja__sin-mapa">
            El mapa no cargó completo: guíate por las direcciones.
          </strong>
        )}
      </figcaption>
    </figure>
  )
}
