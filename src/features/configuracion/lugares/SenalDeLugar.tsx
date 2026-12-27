import { divIcon } from 'leaflet'
import { useEffect, useState } from 'react'
import { Marker, useMap } from 'react-leaflet'
import { coincide, CONSULTA_MENOS_MOVIMIENTO } from '../../../shared/ui/medios'
import { esPuntual, type Lugar } from './lugaresApi'
import type { LugarElegido } from './useLugarElegido'
import './lugares.css'

/** Lo que dura la señal: orienta, y después deja el mapa limpio. */
export const DURACION_SENAL_MS = 10_000
const ZOOM_DE_CERCA = 17

const ICONO = divIcon({ className: 'senal-lugar', iconSize: [44, 44] })

/** Un punto se mira de cerca; un barrio o una calle, enteros. */
function acercar(mapa: ReturnType<typeof useMap>, lugar: Lugar) {
  const quieto = coincide(CONSULTA_MENOS_MOVIMIENTO)
  if (esPuntual(lugar)) {
    const centro: [number, number] = [lugar.lat, lugar.lon]
    if (quieto) mapa.setView(centro, ZOOM_DE_CERCA, { animate: false })
    else mapa.flyTo(centro, ZOOM_DE_CERCA, { duration: 0.8 })
    return
  }
  const { minLat, minLon, maxLat, maxLon } = lugar.bounds
  const recuadro: [[number, number], [number, number]] = [
    [minLat, minLon],
    [maxLat, maxLon],
  ]
  const opciones = { padding: [24, 24] as [number, number], maxZoom: ZOOM_DE_CERCA }
  if (quieto) mapa.fitBounds(recuadro, { ...opciones, animate: false })
  else mapa.flyToBounds(recuadro, { ...opciones, duration: 0.8 })
}

/**
 * Dentro del mapa: lo acerca al lugar buscado y lo señala un momento, con una mira distinta de
 * cualquier marcador. No recibe clics, así que se puede marcar justo debajo.
 */
export function SenalDeLugar({ elegido }: { elegido: LugarElegido }) {
  const mapa = useMap()
  const [vencido, setVencido] = useState<LugarElegido | null>(null)
  useEffect(() => {
    acercar(mapa, elegido.lugar)
    const reloj = setTimeout(() => setVencido(elegido), DURACION_SENAL_MS)
    return () => clearTimeout(reloj)
  }, [mapa, elegido])
  if (vencido === elegido) return null
  const { lat, lon } = elegido.lugar
  return <Marker position={[lat, lon]} icon={ICONO} interactive={false} keyboard={false} />
}
