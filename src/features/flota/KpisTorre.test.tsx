import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '../auth/sessionStore'
import { fetchMock, jwtDePrueba, respuestaJson } from '../auth/testing'
import { KpisTorre } from './KpisTorre'

const base = {
  desde: 'a',
  hasta: 'b',
  entregasATiempo: 87.5,
  entregasCerradas: 8,
  kmRecorridos: 120.25,
  minutosDetenido: 135,
  utilizacion: 40,
  vehiculosEnUso: 2,
  vehiculosOperativos: 5,
  calculadoEn: 'c',
}

function pintar() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <KpisTorre conSenal={1} total={2} alertasSinReconocer={0} alertasAbiertas={0} />
    </QueryClientProvider>,
  )
}

describe('KpisTorre', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION']))
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('dice cuántos vehículos están sin señal', () => {
    fetchMock.mockResolvedValue(respuestaJson(base))
    pintar()
    expect(screen.getByText('de 2 · 1 sin señal')).toBeInTheDocument()
  })

  it('muestra las cuatro cifras del backend', async () => {
    fetchMock.mockResolvedValue(respuestaJson(base))
    pintar()
    expect(screen.getByRole('status', { name: 'Cargando indicadores' })).toBeInTheDocument()
    expect(await screen.findByText('87.5 %')).toBeInTheDocument()
    expect(screen.getByText('120.3')).toBeInTheDocument()
    expect(screen.getByText('2 h 15 min')).toBeInTheDocument()
    expect(screen.getByText('40.0 %')).toBeInTheDocument()
    expect(screen.getByText('2 de 5 operativos')).toBeInTheDocument()
  })

  it('sin entregas cerradas dice "Sin datos", no 0 %', async () => {
    fetchMock.mockResolvedValue(respuestaJson({ ...base, entregasATiempo: 0, entregasCerradas: 0 }))
    pintar()
    expect(await screen.findByText('Sin datos')).toBeInTheDocument()
    expect(screen.queryByText('0.0 %')).not.toBeInTheDocument()
  })

  it('ante un error muestra el mensaje y reintenta', async () => {
    fetchMock.mockResolvedValueOnce(respuestaJson({ title: 'Falla' }, 500))
    fetchMock.mockResolvedValueOnce(respuestaJson(base))
    pintar()
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar')
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(screen.getByText('87.5 %')).toBeInTheDocument())
  })

  it('sin VER_OPERACION no pide los indicadores', () => {
    useSessionStore.getState().setAccessToken(jwtDePrueba([]))
    pintar()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
