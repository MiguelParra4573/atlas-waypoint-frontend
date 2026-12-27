import { fireEvent, screen, within } from '@testing-library/react'

/** La fila de la tabla de una regla, cuando ya está pintada. */
export async function fila(nombre: string) {
  const editar = await screen.findByRole('button', { name: `Editar ${nombre}` })
  return editar.closest('tr')!
}

export const abrirEdicionDe = async (nombre: string) =>
  fireEvent.click(await screen.findByRole('button', { name: `Editar ${nombre}` }))

/** Abre el menú «Más» de una fila y elige una de sus acciones. */
export async function elegirAccion(nombre: string, accion: string) {
  fireEvent.click(await screen.findByRole('button', { name: `Más acciones de ${nombre}` }))
  fireEvent.click(screen.getByRole('menuitem', { name: accion }))
}

export const confirmar = (boton: string) =>
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: boton }))

/** La configuración tal como nace en el backend: apagada y sin zona. */
export const PICO_INICIAL = {
  enabled: false,
  severity: 'MEDIUM',
  geofenceId: null as string | null,
  timeRanges: [
    { start: '06:00', end: '09:30' },
    { start: '16:00', end: '20:00' },
  ],
  digitsByDay: {
    MONDAY: [1, 2],
    TUESDAY: [3, 4],
    WEDNESDAY: [5, 6],
    THURSDAY: [7, 8],
    FRIDAY: [0, 9],
  } as Record<string, number[]>,
  excludedVehicleTypes: [] as string[],
  updatedAt: null as string | null,
  updatedBy: null,
}
