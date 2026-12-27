import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { tonoEstadoVehiculo } from '../../shared/ui/etiquetas'
import { PanelVehiculos } from './PanelVehiculos'
import { useSeleccionStore } from './seleccionStore'
import type { VehiculoEnVivo } from './types'

// Cada fila pide el color de su estado una vez por repintado: sirve para contarlos.
vi.mock('../../shared/ui/etiquetas', async (original) => {
  const real = await original<typeof import('../../shared/ui/etiquetas')>()
  return { ...real, tonoEstadoVehiculo: vi.fn(real.tonoEstadoVehiculo) }
})

const vehiculos: VehiculoEnVivo[] = Array.from({ length: 500 }, (_, i) => ({
  id: `v${i}`,
  plate: `PBA-${i}`,
  status: 'ACTIVE',
  lat: 0,
  lon: 0,
  speedKmh: null,
  headingDeg: null,
  ts: '',
}))

describe('PanelVehiculos con 500 vehículos', () => {
  afterEach(() => useSeleccionStore.getState().reiniciar())

  it('señalar o fijar uno solo repinta su fila', () => {
    render(
      <PanelVehiculos
        vehiculos={vehiculos}
        conteos={{ TODOS: 500, ACTIVE: 500, IDLE: 0, MAINTENANCE: 0, DECOMMISSIONED: 0 }}
        busqueda=""
        estado="TODOS"
        ahora={0}
        restringidosHoy={new Set()}
        onBusqueda={() => {}}
        onEstado={() => {}}
        onVerDetalle={() => {}}
      />,
    )
    const repintadas = vi.mocked(tonoEstadoVehiculo)

    repintadas.mockClear()
    act(() => useSeleccionStore.getState().senalar('v7'))
    expect(repintadas).toHaveBeenCalledTimes(1)

    repintadas.mockClear()
    act(() => useSeleccionStore.getState().senalar('v8'))
    expect(repintadas).toHaveBeenCalledTimes(2)

    repintadas.mockClear()
    act(() => useSeleccionStore.getState().fijar('v9'))
    expect(repintadas).toHaveBeenCalledTimes(1)
  })
})
