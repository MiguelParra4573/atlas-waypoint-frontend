import { useEffect, useLayoutEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'
import { coincide, CONSULTA_ESTRECHA, CONSULTA_MENOS_MOVIMIENTO } from '../../shared/ui/medios'
import { useFlotaStore } from './flotaStore'
import { cabeAlLado, elegirEtiquetas, puntoDeEnfoque, ZOOM_CON_PLACAS } from './geometria'
import { useSeleccionStore } from './seleccionStore'
import type { VehiculoEnVivo } from './types'

/** Piezas sin dibujo propio que viven dentro del mapa porque necesitan conocerlo. */

const ZOOM_DE_CERCA = 15

/** Acerca el mapa al vehículo pedido; con movimiento reducido salta en vez de volar. */
export function Enfocar() {
  const mapa = useMap()
  const enfoque = useSeleccionStore((s) => s.enfoque)
  useEffect(() => {
    const v = enfoque && useFlotaStore.getState().vehiculos[enfoque.id]
    if (!v) return
    const zoom = Math.max(mapa.getZoom(), ZOOM_DE_CERCA)
    const { x: ancho, y: alto } = mapa.getSize()
    const destino = puntoDeEnfoque(ancho, alto, coincide(CONSULTA_ESTRECHA))
    const punto = mapa.project([v.lat, v.lon], zoom)
    const centro = mapa.unproject(
      [punto.x + ancho / 2 - destino.x, punto.y + alto / 2 - destino.y],
      zoom,
    )
    if (coincide(CONSULTA_MENOS_MOVIMIENTO)) mapa.setView(centro, zoom, { animate: false })
    else mapa.flyTo(centro, zoom, { duration: 0.8 })
  }, [mapa, enfoque])

  // Al fijarla pulsando un círculo: si no hay sitio a su lado (mapa estrecho o celular, donde la
  // hoja cubre la parte baja), el mapa se corre para que se vean el vehículo y la tarjeta.
  const fijadoId = useSeleccionStore((s) => s.fijado?.id)
  useEffect(() => {
    const { enfoque: ultimo, acercar } = useSeleccionStore.getState()
    const v = fijadoId ? useFlotaStore.getState().vehiculos[fijadoId] : undefined
    // Quien pidió ubicarlo ya acercó el mapa.
    if (!v || ultimo?.id === v.id) return
    const { x } = mapa.latLngToContainerPoint([v.lat, v.lon])
    const ancho = mapa.getSize().x
    if (coincide(CONSULTA_ESTRECHA) || !cabeAlLado(x, ancho)) acercar(v.id)
  }, [mapa, fijadoId])
  return null
}

/** Dice a la tarjeta en qué punto de la pantalla está su vehículo. */
export function Anclar() {
  const mapa = useMap()
  const id = useSeleccionStore((s) => s.fijado?.id ?? s.previa)
  const lat = useFlotaStore((s) => (id ? s.vehiculos[id]?.lat : undefined))
  const lon = useFlotaStore((s) => (id ? s.vehiculos[id]?.lon : undefined))
  const version = useRef(0)
  // Antes de pintar: la tarjeta no debe aparecer en un sitio y saltar a otro.
  useLayoutEffect(() => {
    const { ponerAncla } = useSeleccionStore.getState()
    if (!id || lat === undefined || lon === undefined) {
      ponerAncla(null)
      return
    }
    const medir = () => {
      const punto = mapa.latLngToContainerPoint([lat, lon])
      const tamano = mapa.getSize()
      ponerAncla({
        id,
        x: punto.x,
        y: punto.y,
        ancho: tamano.x,
        alto: tamano.y,
        version: version.current,
      })
    }
    const alMoverElMapa = () => {
      version.current += 1
      medir()
    }
    medir()
    mapa.on('move zoom resize', alMoverElMapa)
    return () => {
      mapa.off('move zoom resize', alMoverElMapa)
    }
  }, [mapa, id, lat, lon])
  return null
}

const iguales = (a: ReadonlySet<string>, b: ReadonlySet<string>) =>
  a.size === b.size && [...a].every((id) => b.has(id))

/** Decide, desde cierto acercamiento, qué placas se escriben junto a los círculos. */
export function PlacasCercanas({
  vehiculos,
  onCambio,
}: {
  vehiculos: VehiculoEnVivo[]
  onCambio: (actualizar: (antes: ReadonlySet<string>) => ReadonlySet<string>) => void
}) {
  const mapa = useMap()
  useEffect(() => {
    const calcular = () => {
      let elegidas = new Set<string>()
      if (mapa.getZoom() >= ZOOM_CON_PLACAS) {
        const { x, y } = mapa.getSize()
        const puntos = vehiculos.map((v) => {
          const p = mapa.latLngToContainerPoint([v.lat, v.lon])
          return { id: v.id, x: p.x, y: p.y }
        })
        elegidas = elegirEtiquetas(puntos, x, y)
      }
      onCambio((antes) => (iguales(antes, elegidas) ? antes : elegidas))
    }
    calcular()
    mapa.on('moveend zoomend', calcular)
    return () => {
      mapa.off('moveend zoomend', calcular)
    }
  }, [mapa, vehiculos, onCambio])
  return null
}
