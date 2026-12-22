import { Outlet } from 'react-router'
import type { Permission } from './permissions'
import { useTienePermiso } from './sessionStore'

export function Forbidden() {
  return (
    <section role="alert">
      <h1>Prohibido</h1>
      <p>No tienes permiso para ver esta página.</p>
    </section>
  )
}

/** Ruta que exige un permiso: sin él muestra "Prohibido" en lugar de la página. */
export function RequirePermission({ permission }: { permission: Permission }) {
  return useTienePermiso(permission) ? <Outlet /> : <Forbidden />
}
