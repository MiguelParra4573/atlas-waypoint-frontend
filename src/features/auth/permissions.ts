/** Permisos del backend (`Permission`). Llegan en el claim `permissions` del JWT. */
export const PERMISSIONS = [
  'VER_OPERACION',
  'GESTIONAR_ENTREGAS',
  'RECONOCER_ALERTAS',
  'GESTIONAR_FLOTA',
  'GESTIONAR_USUARIOS',
  'GESTIONAR_GEOCERCAS',
  'CONFIRMAR_ENTREGAS',
  'GESTIONAR_ALERTAS',
  'GESTIONAR_INDICADORES',
] as const

export type Permission = (typeof PERMISSIONS)[number]

export function esPermiso(valor: unknown): valor is Permission {
  return PERMISSIONS.some((p) => p === valor)
}
