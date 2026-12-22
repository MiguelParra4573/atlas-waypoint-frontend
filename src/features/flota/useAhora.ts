import { useEffect, useState } from 'react'

/** Hora actual en milisegundos, refrescada cada `intervaloMs`, para calcular antigüedades. */
export function useAhora(intervaloMs = 15_000): number {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), intervaloMs)
    return () => clearInterval(id)
  }, [intervaloMs])
  return ahora
}
