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
