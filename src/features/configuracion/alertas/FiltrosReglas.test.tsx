import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../../shared/ui/Toast'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { SeccionContext } from '../seccionActual'
import { ReglasAlertaPage } from './ReglasAlertaPage'
import { fila, PICO_INICIAL } from './testing'

const base = {
  enabled: true,
  severity: 'MEDIUM',
  updatedAt: null,
  updatedBy: null,
  lecturasDeExceso: 2,
  paradaMinimaS: 600,
  limiteGlobalKmh: 80,
  sinSenalS: 120,
  deFabrica: true,
  vehicleTypes: [] as string[],
  name: null as string | null,
}
const REGLAS = [
  { ...base, id: 'g1', type: 'SPEEDING' },
  { ...base, id: 'g2', type: 'GEOFENCE_EXIT', severity: 'HIGH' },
  {
    ...base,
    id: 'p1',
    type: 'LONG_STOP',
    name: 'Camión varado',
    deFabrica: false,
    vehicleTypes: ['CAMION'],
    enabled: false,
  },
]

function Direccion() {
  return <output data-testid="direccion">{useLocation().search}</output>
}

function pantalla(entrada = '/') {
  fetchMock.mockImplementation((url) =>
    Promise.resolve(respuestaJson(String(url).includes('/pico-y-placa') ? PICO_INICIAL : REGLAS)),
  )
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[entrada]}>
        <ToastProvider>
          <SeccionContext
            value={{
              etiqueta: 'Reglas de alerta',
              grupo: 'Operación',
              permiso: 'GESTIONAR_ALERTAS',
            }}
          >
            <ReglasAlertaPage />
            <Direccion />
          </SeccionContext>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const nombres = () =>
  screen
    .queryAllByRole('button', { name: /^Editar / })
    .map((b) => b.getAttribute('aria-label')!.replace('Editar ', ''))
const elegir = (etiqueta: string, valor: string) =>
  fireEvent.change(
    within(screen.getByRole('search')).getByLabelText(etiqueta, { selector: 'select' }),
    { target: { value: valor } },
  )

describe('Filtros de Reglas de alerta', () => {
  beforeEach(() => vi.stubGlobal('fetch', fetchMock))
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('lee los filtros de la dirección', async () => {
    pantalla('/?origen=propia&estado=inactiva')
    await fila('Camión varado')

    expect(nombres()).toEqual(['Camión varado'])
  })

  it('filtra por tipo, gravedad, estado y origen', async () => {
    pantalla()
    await fila('Pico y placa')

    elegir('Gravedad', 'HIGH')
    expect(nombres()).toEqual(['Salida de zona'])
    elegir('Gravedad', '')
    elegir('Estado', 'activa')
    expect(nombres()).toEqual(['Exceso de velocidad', 'Salida de zona'])
    elegir('Estado', '')
    elegir('Tipo', 'LONG_STOP')
    expect(nombres()).toEqual(['Camión varado'])
    expect(screen.getByTestId('direccion')).toHaveTextContent('?tipo=LONG_STOP')
  })

  it('busca sin tildes en el nombre y la condición, y deja limpiar si nada coincide', async () => {
    pantalla()
    await fila('Pico y placa')
    const buscar = screen.getByRole('searchbox', { name: 'Buscar reglas' })

    fireEvent.change(buscar, { target: { value: 'camion' } })
    await waitFor(() => expect(nombres()).toEqual(['Camión varado']))
    fireEvent.change(buscar, { target: { value: '80 km' } })
    await waitFor(() => expect(nombres()).toEqual(['Exceso de velocidad']))
    fireEvent.change(buscar, { target: { value: 'submarino' } })
    expect(await screen.findByText('Ninguna regla coincide con los filtros')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(nombres()).toHaveLength(4)
  })
})
