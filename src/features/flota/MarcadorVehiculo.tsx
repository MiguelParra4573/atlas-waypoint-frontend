import type { CircleMarker as Circulo, LeafletEventHandlerFnMap } from 'leaflet'
import { memo, useEffect, useMemo, useRef } from 'react'
import { CircleMarker, Tooltip } from 'react-leaflet'
import { coincide, CONSULTA_ESTRECHA } from '../../shared/ui/medios'
import { estiloMarcador } from './listaFlota'
import { useSeleccionStore } from './seleccionStore'
import type { VehiculoEnVivo } from './types'
import { usePosicionSuave } from './usePosicionSuave'

/** Aro que distingue al vehículo señalado o fijado. */
const ARO = { color: '#B07612', weight: 4, fillOpacity: 0 }
/** Invisible: agranda hasta 40 px lo que se puede tocar con el dedo. */
const TOQUE = { stroke: false, fillOpacity: 0 }

/** En el celular no hay puntero: un toque fija la tarjeta y lo demás no hace nada. */
function eventos(id: string): LeafletEventHandlerFnMap {
  const { fijar, entrarCirculo, salirCirculo } = useSeleccionStore.getState()
  return {
    click: () => fijar(id),
    mouseover: () => {
      if (!coincide(CONSULTA_ESTRECHA)) entrarCirculo(id)
    },
    mouseout: () => {
      if (!coincide(CONSULTA_ESTRECHA)) salirCirculo()
    },
  }
}

export const ZonaDeToque = memo(function ZonaDeToque({
  vehiculo: v,
}: {
  vehiculo: VehiculoEnVivo
}) {
  const manejadores = useMemo(() => eventos(v.id), [v.id])
  return (
    <CircleMarker
      center={[v.lat, v.lon]}
      radius={20}
      pathOptions={TOQUE}
      eventHandlers={manejadores}
    />
  )
})

interface Props {
  vehiculo: VehiculoEnVivo
  conSenal: boolean
  /** Escribir la placa junto al círculo sin esperar al puntero. */
  etiquetado: boolean
}

export const MarcadorVehiculo = memo(function MarcadorVehiculo({
  vehiculo: v,
  conSenal,
  etiquetado,
}: Props) {
  const senalado = useSeleccionStore((s) => s.senalado === v.id)
  const fijado = useSeleccionStore((s) => s.fijado?.id === v.id)
  const conTarjeta = useSeleccionStore((s) => (s.fijado?.id ?? s.previa) === v.id)
  // Mientras se lee su tarjeta sigue resaltado, aunque el puntero ya no esté en el círculo.
  const destacado = senalado || conTarjeta
  const centro = usePosicionSuave(v.lat, v.lon, destacado)
  const circulo = useRef<Circulo>(null)
  const manejadores = useMemo(() => eventos(v.id), [v.id])
  // `dashArray` vacío por defecto: al recuperar la señal se quita el punteado.
  const estilo = useMemo(
    () => ({ dashArray: '', ...estiloMarcador(v.status, conSenal) }),
    [v.status, conSenal],
  )

  useEffect(() => {
    if (fijado) circulo.current?.bringToFront()
  }, [fijado])

  const siempre = etiquetado || senalado
  return (
    <>
      {destacado && (
        <CircleMarker center={centro} radius={16} pathOptions={ARO} interactive={false} />
      )}
      <CircleMarker
        ref={circulo}
        center={centro}
        radius={destacado ? 10 : 7}
        pathOptions={estilo}
        eventHandlers={manejadores}
      >
        {/* Con la tarjeta abierta la placa ya se lee ahí. */}
        {!conTarjeta && (
          <Tooltip
            key={String(siempre)}
            permanent={siempre}
            direction="right"
            offset={[8, 0]}
            className="torre__placa"
          >
            {v.plate}
          </Tooltip>
        )}
      </CircleMarker>
    </>
  )
})
