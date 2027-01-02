import { useCallback, useEffect, useState } from 'react'

/** Lo más que se espera a las teselas: sin red, la hoja se imprime igual. */
export const TOPE_MS = 8000

/** Cuándo se puede imprimir: todos los mapas cargaron, o ya se esperó demasiado. */
export function useEsperaDeMapas(claves: string[], activa: boolean) {
  const [cargadas, setCargadas] = useState<ReadonlySet<string>>(() => new Set())
  const [vencidas, setVencidas] = useState<string | null>(null)
  const todas = claves.join()

  useEffect(() => {
    if (!activa) return
    const reloj = setTimeout(() => setVencidas(todas), TOPE_MS)
    return () => clearTimeout(reloj)
  }, [todas, activa])

  const marcar = useCallback(
    (clave: string) =>
      setCargadas((antes) => (antes.has(clave) ? antes : new Set(antes).add(clave))),
    [],
  )
  const vencida = vencidas === todas
  const lista = activa && (vencida || claves.every((c) => cargadas.has(c)))
  return { lista, vencida, marcar }
}
