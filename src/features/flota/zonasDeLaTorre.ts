import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTienePermiso } from '../auth/sessionStore'
import { listarGeocercas, REFRESCO_OCUPACION_MS } from '../configuracion/geocercas/geocercasApi'

/**
 * Las geocercas activas que la Torre dibuja bajo los vehículos, y si se quieren ver. Comparte la
 * consulta con Configuración; sin VER_OPERACION no se piden y, si fallan, la Torre sigue sin ellas.
 */
export function useZonasDeLaTorre() {
  const permitido = useTienePermiso('VER_OPERACION')
  const [visibles, setVisibles] = useState(true)
  const { data } = useQuery({
    queryKey: ['geocercas'],
    queryFn: ({ signal }) => listarGeocercas({ signal }),
    enabled: permitido,
    refetchInterval: REFRESCO_OCUPACION_MS,
  })
  return { zonas: (data ?? []).filter((z) => z.active), visibles, mostrar: setVisibles }
}
