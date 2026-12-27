import { useQuery } from '@tanstack/react-query'
import { useTienePermiso } from '../../auth/sessionStore'
import { CLAVE_TIPOS, listarTipos } from '../tipos/tiposApi'

/**
 * Tipos de vehículo para las reglas propias. `/vehicle-types` pide GESTIONAR_FLOTA, que quien
 * gestiona alertas puede no tener: sin él no se consulta y las reglas se ven con sus códigos.
 */
export function useTiposDeVehiculo() {
  const permitido = useTienePermiso('GESTIONAR_FLOTA')
  const consulta = useQuery({ queryKey: CLAVE_TIPOS, queryFn: listarTipos, enabled: permitido })
  const tipos = consulta.data ?? []
  return {
    tipos,
    nombreDe: (codigo: string) => tipos.find((t) => t.code === codigo)?.name ?? codigo,
    aviso: !permitido
      ? 'No tienes el permiso de gestión de flota: no se puede consultar el catálogo de tipos de vehículo y se muestran sus códigos.'
      : consulta.isError
        ? 'No se pudieron cargar los tipos de vehículo.'
        : null,
    cargando: permitido && consulta.isPending,
  }
}
