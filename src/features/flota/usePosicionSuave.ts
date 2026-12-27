import { useEffect, useRef, useState } from 'react'
import { coincide, CONSULTA_MENOS_MOVIMIENTO } from '../../shared/ui/medios'

const DURACION_MS = 800

/**
 * La posición que dibujar: si `activo`, se desliza hasta cada lectura nueva; si no, o con
 * movimiento reducido, es la lectura misma.
 */
export function usePosicionSuave(lat: number, lon: number, activo: boolean): [number, number] {
  const [dibujada, setDibujada] = useState<[number, number]>(() => [lat, lon])
  const desde = useRef(dibujada)
  const desliza = activo && !coincide(CONSULTA_MENOS_MOVIMIENTO)
  if (!desliza && (dibujada[0] !== lat || dibujada[1] !== lon)) setDibujada([lat, lon])

  // Lo último pintado: de ahí arranca el siguiente deslizamiento. Va antes que la animación.
  useEffect(() => {
    desde.current = dibujada
  }, [dibujada])

  useEffect(() => {
    if (!desliza) return
    const [lat0, lon0] = desde.current
    if (lat0 === lat && lon0 === lon) return
    const inicio = performance.now()
    let cuadro = requestAnimationFrame(function paso(ahora) {
      const t = Math.min(1, Math.max(0, (ahora - inicio) / DURACION_MS))
      setDibujada([lat0 + (lat - lat0) * t, lon0 + (lon - lon0) * t])
      if (t < 1) cuadro = requestAnimationFrame(paso)
    })
    return () => cancelAnimationFrame(cuadro)
  }, [lat, lon, desliza])

  return dibujada
}
