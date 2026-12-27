import { useQuery } from '@tanstack/react-query'
import { useTienePermiso } from '../../auth/sessionStore'
import type { Geocerca } from '../geocercas/geocercasApi'
import { listarTodas } from '../listarTodas'

/**
 * Geocercas para elegir la zona del pico y placa. `GET /geofences` pide VER_OPERACION, que quien
 * gestiona alertas puede no tener: sin él no se consulta. La clave cuelga de la de la pantalla de
 * Geocercas, para refrescarse con sus cambios.
 */
export function useZonas() {
  const permitido = useTienePermiso('VER_OPERACION')
  const consulta = useQuery({
    queryKey: ['geocercas', 'todas'],
    queryFn: ({ signal }) => listarTodas<Geocerca>('/geofences', { signal }),
    enabled: permitido,
  })
  const aviso = !permitido
    ? 'No tienes el permiso «Ver mapa, flota y alertas»: no se puede consultar la lista de zonas. Se conserva la zona actual.'
    : consulta.isError
      ? 'No se pudieron cargar las geocercas. Se conserva la zona actual.'
      : null
  return { zonas: consulta.data, cargando: permitido && consulta.isPending, aviso }
}

/** Lo que implica para una regla propia que su zona esté desactivada o ya no exista. */
export function avisoZonaDeRegla(zona: Geocerca | undefined): string {
  return zona
    ? `La zona «${zona.name}» está desactivada: la regla no vigila mientras siga así. Reactívala en Geocercas o elige otra.`
    : 'La zona de esta regla ya no existe: la regla no vigila. Elige otra.'
}

/**
 * La geocerca elegida y por qué no sirve, si no sirve. Sin la lista no se sabe nada: ni problema
 * ni nombre.
 */
export function zonaElegida(id: string | null, zonas: Geocerca[] | undefined) {
  if (!id || !zonas) return { zona: undefined, problema: null }
  const zona = zonas.find((z) => z.id === id)
  if (!zona) return { zona, problema: 'La zona guardada ya no existe. Elige otra.' }
  return {
    zona,
    problema: zona.active
      ? null
      : `La zona «${zona.name}» está inactiva. Reactívala en Geocercas o elige otra.`,
  }
}
