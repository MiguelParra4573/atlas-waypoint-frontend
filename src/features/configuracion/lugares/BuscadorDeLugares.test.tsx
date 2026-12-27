import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ESPERA_BUSQUEDA_MS } from '../../../shared/ui/useBusqueda'
import { fetchMock, jwtDePrueba, respuestaJson } from '../../auth/testing'
import { useSessionStore } from '../../auth/sessionStore'
import { BuscadorDeLugares } from './BuscadorDeLugares'
import type { Lugar } from './lugaresApi'
import { DURACION_SENAL_MS, SenalDeLugar } from './SenalDeLugar'
import { useLugarElegido } from './useLugarElegido'

const mapa = vi.hoisted(() => ({
  setView: vi.fn(),
  flyTo: vi.fn(),
  fitBounds: vi.fn(),
  flyToBounds: vi.fn(),
}))
vi.mock('react-leaflet', () => ({
  useMap: () => mapa,
  Marker: ({ position }: { position: [number, number] }) => (
    <div data-testid="senal">{position.join()}</div>
  ),
}))

const CRUCE: Lugar = {
  id: 'l1',
  name: 'Amazonas y Naciones Unidas',
  kind: 'INTERSECTION',
  sector: 'Iñaquito',
  lat: -0.1763,
  lon: -78.4855,
  bounds: { minLat: -0.1764, minLon: -78.4856, maxLat: -0.1762, maxLon: -78.4854 },
}
const BARRIO: Lugar = {
  id: 'l2',
  name: 'La Carolina',
  kind: 'NEIGHBORHOOD',
  sector: null,
  lat: -0.18,
  lon: -78.48,
  bounds: { minLat: -0.19, minLon: -78.49, maxLat: -0.17, maxLon: -78.47 },
}

const alEnviar = vi.fn()
const alUsarPunto = vi.fn()

function Pantalla({ conPunto = true }: { conPunto?: boolean }) {
  const [elegido, elegir] = useLugarElegido()
  const [montado, setMontado] = useState(true)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        alEnviar()
      }}
    >
      <BuscadorDeLugares
        elegido={elegido}
        alElegir={elegir}
        alUsarPunto={conPunto ? alUsarPunto : undefined}
      />
      {montado && elegido && <SenalDeLugar elegido={elegido} />}
      <button type="button" onClick={() => setMontado(false)}>
        Quitar mapa
      </button>
      <button type="submit">Guardar</button>
    </form>
  )
}

const campo = () => screen.getByRole('combobox', { name: 'Buscar un lugar en el mapa' })

/** Escribe, deja pasar la espera y la respuesta. */
async function buscar(texto: string) {
  fireEvent.change(campo(), { target: { value: texto } })
  await act(() => vi.advanceTimersByTimeAsync(ESPERA_BUSQUEDA_MS))
}

const elegir = (nombre: RegExp) => fireEvent.click(screen.getByRole('option', { name: nombre }))

function sesion(...permisos: string[]) {
  useSessionStore.getState().setAccessToken(jwtDePrueba(permisos, 'ADMIN'))
}

describe('BuscadorDeLugares', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation(() => Promise.resolve(respuestaJson({ items: [CRUCE, BARRIO] })))
    sesion('GESTIONAR_GEOCERCAS')
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
    fetchMock.mockReset()
    useSessionStore.getState().clear()
  })

  it('sin permiso de geocercas ni de entregas no se muestra', () => {
    sesion('VER_OPERACION')
    render(<Pantalla />)

    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('con GESTIONAR_ENTREGAS también sirve y atribuye a OpenStreetMap', () => {
    sesion('GESTIONAR_ENTREGAS')
    render(<Pantalla />)

    expect(campo()).toHaveAttribute('maxlength', '100')
    expect(
      screen.getByRole('link', { name: '© colaboradores de OpenStreetMap' }),
    ).toBeInTheDocument()
  })

  it('pide desde tres letras y muestra nombre, clase y sector', async () => {
    render(<Pantalla />)

    await buscar('am')
    expect(fetchMock).not.toHaveBeenCalled()
    await buscar('amaz')

    expect(String(fetchMock.mock.calls[0]![0])).toMatch(/\/places\?q=amaz&limit=10$/)
    expect(screen.getByRole('option', { name: /Cruce · Iñaquito/ })).toHaveTextContent(
      'Amazonas y Naciones Unidas',
    )
    expect(screen.getByRole('option', { name: /La Carolina/ })).toHaveTextContent('Barrio')
  })

  it('un cruce acerca el mapa, lo señala un momento y ofrece usar el punto', async () => {
    render(<Pantalla />)
    await buscar('amazonas')

    elegir(/Naciones Unidas/)

    expect(mapa.flyTo).toHaveBeenCalledExactlyOnceWith([CRUCE.lat, CRUCE.lon], 17, {
      duration: 0.8,
    })
    expect(screen.getByTestId('senal')).toHaveTextContent('-0.1763,-78.4855')
    expect(alUsarPunto).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(DURACION_SENAL_MS))
    expect(screen.queryByTestId('senal')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Usar este punto' }))
    expect(alUsarPunto).toHaveBeenCalledExactlyOnceWith(CRUCE.lat, CRUCE.lon)
  })

  it('un barrio se ve entero y no ofrece usar un punto', async () => {
    render(<Pantalla />)
    await buscar('carolina')

    elegir(/La Carolina/)

    expect(mapa.flyToBounds).toHaveBeenCalledExactlyOnceWith(
      [
        [-0.19, -78.49],
        [-0.17, -78.47],
      ],
      { padding: [24, 24], maxZoom: 17, duration: 0.8 },
    )
    expect(screen.queryByRole('button', { name: 'Usar este punto' })).not.toBeInTheDocument()
  })

  it('con movimiento reducido salta sin animar', async () => {
    vi.stubGlobal('matchMedia', (consulta: string) => ({
      matches: consulta.includes('reduced-motion'),
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    render(<Pantalla />)
    await buscar('amazonas')

    elegir(/Naciones Unidas/)

    expect(mapa.setView).toHaveBeenCalledWith([CRUCE.lat, CRUCE.lon], 17, { animate: false })
    expect(mapa.flyTo).not.toHaveBeenCalled()
  })

  it('donde no se elige un punto no ofrece usarlo', async () => {
    render(<Pantalla conPunto={false} />)
    await buscar('amazonas')

    elegir(/Naciones Unidas/)

    expect(screen.queryByRole('button', { name: 'Usar este punto' })).not.toBeInTheDocument()
  })

  it('Enter en el buscador no envía el formulario, ni con la lista cerrada', async () => {
    render(<Pantalla />)
    await buscar('amazonas')

    const conLista = fireEvent.keyDown(campo(), { key: 'Enter' })
    const sinLista = fireEvent.keyDown(campo(), { key: 'Enter' })

    expect([conLista, sinLista]).toEqual([false, false])
  })

  it('sin resultados sugiere probar con el barrio o la calle', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(respuestaJson({ items: [] })))
    render(<Pantalla />)

    await buscar('zzzz')

    expect(
      screen.getByText('Sin resultados. Prueba con el nombre del barrio o de la calle.'),
    ).toBeVisible()
  })

  it.each([
    [429, { 'Retry-After': '12' }, /Demasiadas búsquedas seguidas\. Espera 12 s/],
    [500, {}, 'No se pudo buscar. Reintenta en un momento.'],
  ])('con un %i lo explica', async (status, headers, texto) => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(new Response('{}', { status, headers: headers as HeadersInit })),
    )
    render(<Pantalla />)

    await buscar('amazonas')

    expect(screen.getByText(texto, { selector: '.combobox__estado span' })).toBeVisible()
  })
})
