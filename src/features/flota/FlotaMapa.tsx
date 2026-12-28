import 'leaflet/dist/leaflet.css'
import { memo, useEffect, useState } from 'react'
import { MapContainer, Pane, useMap, ZoomControl } from 'react-leaflet'
import { CapaBase } from '../../shared/mapa/CapaBase'
import { ZonaEnMapa } from '../../shared/mapa/ZonaEnMapa'
import { QUITO } from '../../shared/geo'
import { CONSULTA_ESTRECHA, useCoincide } from '../../shared/ui/medios'
import { Anclar, Enfocar, PlacasCercanas } from './capasDelMapa'
import { tieneSenal } from './listaFlota'
import { MarcadorVehiculo, ZonaDeToque } from './MarcadorVehiculo'
import type { VehiculoEnVivo } from './types'
import type { Geocerca } from '../configuracion/geocercas/geocercasApi'

interface Props {
  vehiculos: VehiculoEnVivo[]
  ahora: number
  zonas?: readonly Geocerca[]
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

const SIN_PLACAS: ReadonlySet<string> = new Set()
const SIN_ZONAS: readonly Geocerca[] = []

/** Memorizado: un cambio en la dirección que no altera lo que se ve no repinta el mapa. */
export const FlotaMapa = memo(function FlotaMapa({ vehiculos, ahora, zonas = SIN_ZONAS }: Props) {
  const estrecha = useCoincide(CONSULTA_ESTRECHA)
  const [etiquetados, setEtiquetados] = useState(SIN_PLACAS)
  return (
    <MapContainer
      center={QUITO}
      zoom={12}
      zoomControl={false}
      style={{ height: '100%', width: '100%' }}
    >
      <CapaBase />
      <AjustarAlTamano />
      {/* Por debajo de la capa de los vehículos (400): ni los tapan ni les quitan el clic. */}
      <Pane name="zonas" style={{ zIndex: 350 }}>
        {zonas.map((z) => (
          <ZonaEnMapa key={z.id} zona={z} />
        ))}
      </Pane>
      <ZoomControl position="bottomright" />
      <Enfocar />
      <Anclar />
      <PlacasCercanas vehiculos={vehiculos} onCambio={setEtiquetados} />
      {/* Todas las zonas de toque antes que los círculos, para que no los tapen. */}
      {estrecha && vehiculos.map((v) => <ZonaDeToque key={v.id} vehiculo={v} />)}
      {vehiculos.map((v) => (
        <MarcadorVehiculo
          key={v.id}
          vehiculo={v}
          conSenal={tieneSenal(v, ahora)}
          etiquetado={etiquetados.has(v.id)}
        />
      ))}
    </MapContainer>
  )
})
