import { createContext, useContext } from 'react'
import type { Permission } from '../auth/permissions'
import type { TonoGrupo } from './secciones'

/** Datos de una sección de Configuración que necesita su página (título y migas de pan). */
export interface DatosSeccion {
  etiqueta: string
  grupo: string
  /** Color del grupo en las migas; sin él se ven en el color del texto. */
  tono?: TonoGrupo
  permiso: Permission
}

export const SeccionContext = createContext<DatosSeccion | null>(null)

/** La sección que el layout tiene abierta. Solo válida dentro de `ConfigLayout`. */
export function useSeccionActual(): DatosSeccion {
  const seccion = useContext(SeccionContext)
  if (!seccion) throw new Error('useSeccionActual debe usarse dentro de ConfigLayout')
  return seccion
}
