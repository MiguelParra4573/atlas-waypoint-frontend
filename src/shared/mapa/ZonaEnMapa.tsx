import { divIcon, type DivIcon } from 'leaflet'
import { Marker, Polygon, Tooltip } from 'react-leaflet'
import { entradaDe } from '../ui/catalogo'
import { descripcionDeZona, type ZonaDibujada } from './zona'
import './zonas.css'

/** Un icono por aspecto: crear uno en cada pintado haría a Leaflet rehacer la marca. */
const iconos = new Map<string, DivIcon>()

function iconoDe(purpose: string, active: boolean): DivIcon {
  const clases = `zona-marca zona--${purpose}${active ? '' : ' zona--inactiva'}`
  let icono = iconos.get(clases)
  if (!icono) {
    icono = divIcon({
      className: clases,
      html: `<span class="i ${entradaDe('proposito', purpose).icono}" aria-hidden="true"></span>`,
      iconSize: [24, 24],
    })
    iconos.set(clases, icono)
  }
  return icono
}

interface Props {
  zona: ZonaDibujada
  resaltada?: boolean | undefined
  onClic?: (() => void) | undefined
  /** Capa de Leaflet donde va, para que no tape otras cosas. */
  pane?: string | undefined
}

/** El contorno de una geocerca con el color de su propósito, su icono en el centro y sus datos. */
export function ZonaEnMapa({ zona, resaltada = false, onClic, pane }: Props) {
  const puntos = zona.polygon.map((v): [number, number] => [v.lat, v.lon])
  const centro: [number, number] = [
    puntos.reduce((suma, p) => suma + p[0], 0) / puntos.length,
    puntos.reduce((suma, p) => suma + p[1], 0) / puntos.length,
  ]
  const capa = pane ? { pane } : {}
  return (
    <>
      <Polygon
        // Leaflet solo lee la clase al crear el trazo.
        key={`${zona.purpose}:${zona.active}`}
        positions={puntos}
        pathOptions={{
          className: `zona zona--${zona.purpose}`,
          weight: resaltada ? 5 : 2,
          fillOpacity: resaltada ? 0.28 : 0.12,
          ...(!zona.active && { dashArray: '6 6' }),
        }}
        {...(onClic && { eventHandlers: { click: onClic } })}
        {...capa}
      >
        <Tooltip sticky>
          <strong>{zona.name}</strong>
          <br />
          {descripcionDeZona(zona)}
        </Tooltip>
      </Polygon>
      <Marker
        position={centro}
        icon={iconoDe(zona.purpose, zona.active)}
        interactive={false}
        keyboard={false}
        {...capa}
      />
    </>
  )
}
