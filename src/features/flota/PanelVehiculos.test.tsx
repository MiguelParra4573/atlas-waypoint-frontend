import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { tonoEstadoVehiculo } from '../../shared/ui/etiquetas'
import { useFiltros } from '../../shared/ui/useFiltros'
import { FILTROS_TORRE } from './filtrosTorre'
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

const NINGUNO = new Set<string>()
const nada = () => {}

function Panel({ lista = vehiculos }: { lista?: VehiculoEnVivo[] }) {
  const filtrado = useFiltros(FILTROS_TORRE)
  return (
    <PanelVehiculos
      vehiculos={lista}
      conteos={{ TODOS: 500, ACTIVE: 500, IDLE: 0, MAINTENANCE: 0, DECOMMISSIONED: 0 }}
      sinSenal={500}
      filtrado={filtrado}
      ahora={0}
      restringidosHoy={NINGUNO}
      onVerDetalle={nada}
    />
  )
}

describe('PanelVehiculos con 500 vehículos', () => {
  afterEach(() => useSeleccionStore.getState().reiniciar())

  it('señalar o fijar uno solo repinta su fila', () => {
    render(
      <MemoryRouter>
        <Panel />
      </MemoryRouter>,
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

describe('velocidad de cada fila', () => {
  const con = (id: string, datos: Partial<VehiculoEnVivo>): VehiculoEnVivo => ({
    ...vehiculos[0]!,
    id,
    plate: id,
    ts: new Date(0).toISOString(),
    speedLimitKmh: 50,
    ...datos,
  })
  const km = (texto: string) => screen.getByText(texto, { exact: false, selector: '.flota__kmh' })

  it('lleva el color del semáforo, y un exceso se dice con palabras', () => {
    render(
      <MemoryRouter>
        <Panel
          lista={[
            con('verde', { speedKmh: 40.2 }),
            con('amarillo', { speedKmh: 48 }),
            con('rojo', { speedKmh: 62 }),
            con('sin-limite', { speedKmh: 88, speedLimitKmh: null }),
            con('sin-senal', { speedKmh: 77, ts: new Date(-3_600_000).toISOString() }),
          ]}
        />
      </MemoryRouter>,
    )
    expect(km('40 km/h')).toHaveClass('flota__kmh--ok')
    expect(km('48 km/h')).toHaveClass('flota__kmh--wa')
    expect(km('62 km/h')).toHaveClass('flota__kmh--er')
    expect(km('62 km/h')).toHaveTextContent('Exceso de velocidad, límite 50: 62 km/h')
    expect(km('88 km/h').className).toBe('num flota__kmh')
    expect(km('77 km/h').className).toBe('num flota__kmh')
  })
})
