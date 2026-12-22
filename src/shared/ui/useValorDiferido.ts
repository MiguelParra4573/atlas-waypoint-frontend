import { useEffect, useState } from 'react'

/** Devuelve `valor` tras `ms` sin cambios: evita una petición al servidor por cada tecla. */
export function useValorDiferido<T>(valor: T, ms = 300): T {
  const [diferido, setDiferido] = useState(valor)
  useEffect(() => {
    const t = setTimeout(() => setDiferido(valor), ms)
    return () => clearTimeout(t)
  }, [valor, ms])
  return diferido
}
