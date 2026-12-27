import 'leaflet/dist/leaflet.css'
import { useEffect, useState } from 'react'
import { MapContainer, useMap, ZoomControl } from 'react-leaflet'
import { CapaBase } from '../../shared/mapa/CapaBase'
import { QUITO } from '../../shared/geo'
import { CONSULTA_ESTRECHA, useCoincide } from '../../shared/ui/medios'
import { Anclar, Enfocar, PlacasCercanas } from './capasDelMapa'
import { tieneSenal } from './listaFlota'
import { MarcadorVehiculo, ZonaDeToque } from './MarcadorVehiculo'
import type { VehiculoEnVivo } from './types'

interface Props {
  vehiculos: VehiculoEnVivo[]
  ahora: number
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

export function FlotaMapa({ vehiculos, ahora }: Props) {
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
}
