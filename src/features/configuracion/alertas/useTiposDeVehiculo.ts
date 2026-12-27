import { useQuery } from '@tanstack/react-query'
import type { Permission } from '../../auth/permissions'
import { useTieneAlgunPermiso } from '../../auth/sessionStore'
import { CLAVE_TIPOS, listarTipos, type TipoVehiculo } from '../tipos/tiposApi'

/** Los dos permisos con los que el backend deja leer `/vehicle-types`. */
const PERMISOS_DE_LECTURA: readonly Permission[] = ['GESTIONAR_FLOTA', 'GESTIONAR_ALERTAS']

/** Tipos de vehículo para las reglas de alerta. Sin permiso se muestran los códigos. */
export function useTiposDeVehiculo() {
  const permitido = useTieneAlgunPermiso(PERMISOS_DE_LECTURA)
  const consulta = useQuery({ queryKey: CLAVE_TIPOS, queryFn: listarTipos, enabled: permitido })
  const tipos = consulta.data ?? []
  return {
    tipos,
    nombreDe: (codigo: string) => tipos.find((t) => t.code === codigo)?.name ?? codigo,
    aviso: !permitido
      ? 'No tienes permiso para consultar el catálogo de tipos de vehículo: se muestran sus códigos.'
      : consulta.isError
        ? 'No se pudieron cargar los tipos de vehículo.'
        : null,
    cargando: permitido && consulta.isPending,
  }
}

/**
 * Casillas de tipos: los activos, más los ya elegidos aunque estén de baja, más los que ya tenía
 * guardados (`guardados`) y no vienen en el catálogo.
 */
export function opcionesDeTipos(
  tipos: readonly TipoVehiculo[],
  elegidos: readonly string[],
  guardados: readonly string[],
): { code: string; texto: string }[] {
  return [
    ...tipos
      .filter((t) => t.active || elegidos.includes(t.code))
      .map((t) => ({ code: t.code, texto: t.active ? t.name : `${t.name} (de baja)` })),
    ...guardados
      .filter((codigo) => !tipos.some((t) => t.code === codigo))
      .map((codigo) => ({ code: codigo, texto: codigo })),
  ]
}
