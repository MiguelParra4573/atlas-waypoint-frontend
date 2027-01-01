import { useEffect, useRef, useState } from 'react'
import { coincide, CONSULTA_MENOS_MOVIMIENTO } from './medios'

/** Casi lo que tarda en llegar la lectura siguiente: el movimiento se ve continuo. */
const DURACION_MS = 1000

/**
 * El valor que dibujar: si `activo`, pasa de forma continua de una lectura a la siguiente; si no,
 * o con movimiento reducido, es la lectura misma. Desde o hacia `null` no hay transición.
 */
export function useValorSuave(valor: number | null, activo: boolean): number | null {
  const [dibujado, setDibujado] = useState(valor)
  const desde = useRef(dibujado)
  const desliza =
    activo && valor !== null && dibujado !== null && !coincide(CONSULTA_MENOS_MOVIMIENTO)
  if (!desliza && dibujado !== valor) setDibujado(valor)

  // Lo último pintado: de ahí arranca la transición siguiente. Va antes que la animación.
  useEffect(() => {
    desde.current = dibujado
  }, [dibujado])

  useEffect(() => {
    const inicial = desde.current
    if (!desliza || valor === null || inicial === null || inicial === valor) return
    const inicio = performance.now()
    let cuadro = requestAnimationFrame(function paso(ahora) {
      const t = Math.min(1, Math.max(0, (ahora - inicio) / DURACION_MS))
      setDibujado(t < 1 ? inicial + (valor - inicial) * t : valor)
      if (t < 1) cuadro = requestAnimationFrame(paso)
    })
    return () => cancelAnimationFrame(cuadro)
  }, [valor, desliza])

  return dibujado
}
