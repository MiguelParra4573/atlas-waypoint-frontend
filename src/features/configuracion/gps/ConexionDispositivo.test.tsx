import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { ConexionDispositivo } from './ConexionDispositivo'
import { esDireccionLocal, type Dispositivo, type GuiaConexion } from './gpsApi'

const DISPOSITIVO: Dispositivo = {
  id: 'g2',
  imei: '356938035643809',
  model: 'Queclink',
  vehicleId: 'v1',
  active: true,
  tieneToken: false,
  lastSignal: null,
  lastRejection: null,
}
const GUIA: GuiaConexion = {
  phoneUrlBase: 'https://flota.ejemplo.com',
  gateway: {
    host: 'gps.ejemplo.com',
    enabled: true,
    brands: [{ code: 'teltonika', name: 'Teltonika', protocol: 'teltonika', port: 5027 }],
  },
}

const onCopiar = vi.fn()
const onCerrar = vi.fn()
const tokens = () => fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/g2/token'))

function ventana(guia: GuiaConexion = GUIA, extra: Partial<Dispositivo> = {}) {
  fetchMock.mockImplementation((url) =>
    Promise.resolve(
      String(url).endsWith('/connection-guide')
        ? respuestaJson(guia)
        : respuestaJson({ token: 'tok-123' }),
    ),
  )
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ConexionDispositivo
        dispositivo={{ ...DISPOSITIVO, ...extra }}
        onCopiar={onCopiar}
        onCerrar={onCerrar}
      />
    </QueryClientProvider>,
  )
  return within(screen.getByRole('dialog'))
}

const elegir = (nombre: string) => fireEvent.click(screen.getByRole('button', { name: nombre }))
const elegirMarca = async () => {
  fireEvent.change(await screen.findByLabelText('Marca del equipo'), {
    target: { value: 'teltonika' },
  })
}

describe('ConexionDispositivo', () => {
  beforeEach(() => vi.stubGlobal('fetch', fetchMock))
  afterEach(() => {
    fetchMock.mockReset()
    onCopiar.mockReset()
    onCerrar.mockReset()
    vi.unstubAllGlobals()
  })

  it('no crea ninguna dirección hasta elegir celular, y la muestra una vez para copiar', async () => {
    const v = ventana()
    expect(tokens()).toHaveLength(0)
    elegir('Celular')

    const url = 'https://flota.ejemplo.com/ingesta/osmand?token=tok-123'
    expect(await v.findByText(url)).toBeInTheDocument()
    expect(v.getByText('356938035643809')).toBeInTheDocument()
    expect(v.getByText(/no se vuelve a mostrar/)).toBeInTheDocument()
    expect(v.getByText(/trae un servidor puesto/)).toBeInTheDocument()
    expect(v.queryByText(/localhost/)).not.toBeInTheDocument()
    fireEvent.click(v.getByRole('button', { name: 'Copiar url del servidor' }))
    expect(onCopiar).toHaveBeenCalledWith('URL del servidor', url)

    elegir('GPS físico')
    elegir('Celular')
    expect(tokens()).toHaveLength(1)
    fireEvent.click(v.getByRole('button', { name: 'Cerrar ventana' }))
    expect(onCerrar).toHaveBeenCalled()
  })

  it('sin dirección configurada usa la base actual y avisa que es localhost', async () => {
    const v = ventana({ ...GUIA, phoneUrlBase: '' })
    elegir('Celular')

    expect(
      await v.findByText('http://localhost:8080/ingesta/osmand?token=tok-123'),
    ).toBeInTheDocument()
    expect(v.getByText(/un teléfono no puede alcanzarla/)).toBeInTheDocument()
  })

  it('si ya había dirección, pide confirmación antes de crear otra', async () => {
    const v = ventana(GUIA, { tieneToken: true })
    elegir('Celular')

    const crear = await v.findByRole('button', { name: 'Crear una dirección nueva' })
    expect(v.getByText(/queda desconectado/)).toBeInTheDocument()
    expect(tokens()).toHaveLength(0)
    fireEvent.click(crear)
    await waitFor(() => expect(tokens()).toHaveLength(1))
  })

  it('muestra y copia servidor, puerto, protocolo e IMEI de la marca elegida', async () => {
    const v = ventana()
    elegir('GPS físico')
    await elegirMarca()

    for (const [boton, etiqueta, valor] of [
      ['Copiar servidor', 'Servidor', 'gps.ejemplo.com'],
      ['Copiar puerto', 'Puerto', '5027'],
      ['Copiar protocolo', 'Protocolo', 'teltonika'],
      ['Copiar IMEI', 'IMEI', '356938035643809'],
    ] as const) {
      fireEvent.click(v.getByRole('button', { name: boton }))
      expect(onCopiar).toHaveBeenLastCalledWith(etiqueta, valor)
    }
    expect(v.getByText(/no puede comprobar si el equipo envía una copia/)).toBeInTheDocument()
    expect(tokens()).toHaveLength(0)
  })

  it('con la pasarela apagada dice qué falta y no muestra datos', async () => {
    const v = ventana({ ...GUIA, gateway: { ...GUIA.gateway, host: '', enabled: false } })
    elegir('GPS físico')

    expect(await v.findByText(/todavía no está disponible/)).toBeInTheDocument()
    expect(v.getByText(/falta definir la dirección pública/)).toBeInTheDocument()
    expect(v.queryByLabelText('Marca del equipo')).not.toBeInTheDocument()
  })

  it('sin marcas habilitadas lo explica', async () => {
    const v = ventana({ ...GUIA, gateway: { ...GUIA.gateway, brands: [] } })
    elegir('GPS físico')
    expect(await v.findByText(/No hay ninguna marca habilitada/)).toBeInTheDocument()
  })

  it('avisa antes de empezar que falta el vehículo', () => {
    const v = ventana(GUIA, { vehicleId: null })
    expect(v.getByText(/no tiene vehículo/)).toBeInTheDocument()
  })

  it('reconoce las direcciones que un equipo externo no puede alcanzar', () => {
    for (const d of ['http://localhost:8080', 'https://127.0.0.1', '127.0.0.1', 'LOCALHOST'])
      expect(esDireccionLocal(d)).toBe(true)
    for (const d of ['https://flota.ejemplo.com', 'gps.ejemplo.com', 'http://192.168.1.10:8080'])
      expect(esDireccionLocal(d)).toBe(false)
  })
})
