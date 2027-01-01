import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'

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
  entregasAtrasadas: 3,
  excesosDeVelocidad: 7,
  salidasDeZona: 1,
  calculadoEn: 'c',
}

const ver = (code: string, target?: number, visible = true) => ({ code, visible, target })
const SEIS = [
  ver('VEHICULOS_CON_SENAL', 95),
  ver('ALERTAS_SIN_RECONOCER', 10),
  ver('ENTREGAS_A_TIEMPO', 90),
  ver('UTILIZACION', 60),
  ver('KM_RECORRIDOS'),
  ver('TIEMPO_DETENIDO'),
]

function servidor(indicators: object[] = SEIS, kpis: () => Response = () => respuestaJson(base)) {
  fetchMock.mockImplementation((url) =>
    Promise.resolve(String(url).endsWith('/kpi-settings') ? respuestaJson({ indicators }) : kpis()),
  )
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

const tarjeta = async (titulo: string) =>
  (await screen.findByText(titulo)).parentElement as HTMLElement

describe('KpisTorre', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('fetch', fetchMock)
    useSessionStore.getState().setAccessToken(jwtDePrueba(['VER_OPERACION']))
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('muestra las cifras vivas y las del backend', async () => {
    servidor()
    pintar()
    expect(screen.getByRole('status', { name: 'Cargando indicadores' })).toBeInTheDocument()
    expect(await screen.findByText('87.5 %')).toBeInTheDocument()
    expect(screen.getByText('de 2 · 1 sin señal')).toBeInTheDocument()
    expect(screen.getByText('120.3')).toBeInTheDocument()
    expect(screen.getByText('2 h 15 min')).toBeInTheDocument()
    expect(screen.getByText('40.0 %')).toBeInTheDocument()
    expect(screen.getByText('2 de 5 operativos')).toBeInTheDocument()
  })

  it('sigue el orden configurado y no pinta los ocultos', async () => {
    servidor([ver('SALIDAS_DE_ZONA'), ver('KM_RECORRIDOS', undefined, false), ver('UTILIZACION')])
    pintar()
    await screen.findByText('40.0 %')
    const titulos = [...document.querySelectorAll('.kpi > .a-cap')].map((e) => e.textContent)
    expect(titulos).toEqual(['Salidas de zona', 'Utilización de flota'])
  })

  it('dice con texto y color cómo va cada meta', async () => {
    servidor()
    pintar()
    await screen.findByText('87.5 %')
    expect(await tarjeta('Vehículos con señal')).toHaveClass('kpi--er')
    expect(await tarjeta('Entregas a tiempo')).toHaveClass('kpi--wa')
    expect(await tarjeta('Alertas sin reconocer')).toHaveTextContent('En meta Meta: máximo 10')
    expect(await tarjeta('Utilización de flota')).toHaveTextContent(
      'Fuera de meta Meta: 60 % o más',
    )
    expect(await tarjeta('Km recorridos')).not.toHaveTextContent('Meta')
  })

  it('sin entregas cerradas dice "Sin datos", no 0 %, y no juzga la meta', async () => {
    servidor(SEIS, () => respuestaJson({ ...base, entregasATiempo: 0, entregasCerradas: 0 }))
    pintar()
    expect(await screen.findByText('Sin datos')).toBeInTheDocument()
    expect(screen.queryByText('0.0 %')).not.toBeInTheDocument()
    expect((await tarjeta('Entregas a tiempo')).className).toBe('kpi')
  })

  it('se oculta, resume lo que está fuera de meta y lo recuerda', async () => {
    servidor()
    pintar()
    await screen.findByText('87.5 %')
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar indicadores' }))

    expect(screen.queryByText('Km recorridos')).not.toBeInTheDocument()
    expect(screen.getByText('2 fuera de meta')).toBeInTheDocument()
    expect(
      screen.getByText('Vehículos con señal: 1 · Utilización de flota: 40.0 %'),
    ).toBeInTheDocument()
    expect(localStorage.getItem('waypoint.torre.indicadores-ocultos')).toBe('si')

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar indicadores' }))
    expect(screen.getByText('Km recorridos')).toBeInTheDocument()
  })

  it('ante un error deja las cifras vivas y reintenta', async () => {
    let falla = true
    servidor(SEIS, () => (falla ? respuestaJson({ title: 'Falla' }, 500) : respuestaJson(base)))
    pintar()
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar')
    expect(screen.getByText('Vehículos con señal')).toBeInTheDocument()
    falla = false
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('87.5 %')).toBeInTheDocument()
  })

  it('sin VER_OPERACION no pide nada y deja las cifras vivas', () => {
    useSessionStore.getState().setAccessToken(jwtDePrueba([]))
    pintar()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.getByText('Alertas sin reconocer')).toBeInTheDocument()
  })
})
