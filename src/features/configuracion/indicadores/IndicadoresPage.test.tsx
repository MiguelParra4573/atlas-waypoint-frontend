import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../../shared/ui/Toast'
import { fetchMock, respuestaJson } from '../../auth/testing'
import { SeccionContext } from '../seccionActual'
import { filtrarMeta } from './borrador'
import { IndicadoresPage } from './IndicadoresPage'

const INICIAL = [
  { code: 'VEHICULOS_CON_SENAL', visible: true, target: 95 },
  { code: 'TIEMPO_DETENIDO', visible: true, target: 90 },
  { code: 'KM_RECORRIDOS', visible: false },
]

let escritura: () => Response | null

function pantalla() {
  fetchMock.mockImplementation((_url, init) =>
    Promise.resolve(
      init?.method === 'PUT'
        ? (escritura() ?? respuestaJson(JSON.parse(String(init.body))))
        : respuestaJson({ indicators: INICIAL }),
    ),
  )
  render(
    <MemoryRouter>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <ToastProvider>
          <SeccionContext
            value={{
              etiqueta: 'Indicadores',
              grupo: 'Operación',
              permiso: 'GESTIONAR_INDICADORES',
            }}
          >
            <IndicadoresPage />
          </SeccionContext>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

const guardar = () => screen.getByRole('button', { name: 'Guardar' })
const enviado = () =>
  JSON.parse(String(fetchMock.mock.calls.find(([, i]) => i?.method === 'PUT')?.[1]?.body))

describe('IndicadoresPage', () => {
  beforeEach(() => {
    escritura = () => null
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('guarda el orden, la visibilidad y la meta en la unidad del backend', async () => {
    pantalla()
    expect(await screen.findByLabelText('Meta máxima de Tiempo detenido (h)')).toHaveValue('1.5')
    expect(guardar()).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Subir Tiempo detenido' }))
    expect(screen.getByText('Tiempo detenido: puesto 1 de 3')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: /Km recorridos/ }))
    fireEvent.change(screen.getByLabelText('Meta máxima de Tiempo detenido (h)'), {
      target: { value: '2,5' },
    })
    fireEvent.change(screen.getByLabelText('Meta mínima de Vehículos con señal (%)'), {
      target: { value: '' },
    })
    fireEvent.click(guardar())

    expect(await screen.findByText('Indicadores guardados')).toBeInTheDocument()
    expect(enviado()).toEqual({
      indicators: [
        { code: 'TIEMPO_DETENIDO', visible: true, target: 150 },
        { code: 'VEHICULOS_CON_SENAL', visible: true, target: null },
        { code: 'KM_RECORRIDOS', visible: true, target: null },
      ],
    })
    expect(guardar()).toBeDisabled()
  })

  it('no deja guardar un porcentaje mayor a 100 ni todo oculto', async () => {
    pantalla()
    const meta = await screen.findByLabelText('Meta mínima de Vehículos con señal (%)')
    fireEvent.change(meta, { target: { value: '101' } })
    expect(screen.getByRole('alert')).toHaveTextContent('El máximo es 100.')
    expect(guardar()).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Vehículos con señal/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Tiempo detenido/ }))
    expect(screen.getByRole('alert')).toHaveTextContent('Deja visible al menos un indicador.')
    expect(guardar()).toBeDisabled()
  })

  it('si el servidor falla, avisa y conserva lo escrito', async () => {
    escritura = () => respuestaJson({ title: 'Falla', detail: 'No se pudo' }, 500)
    pantalla()
    fireEvent.click(await screen.findByRole('checkbox', { name: /Km recorridos/ }))
    fireEvent.click(guardar())

    await vi.waitFor(() => expect(document.querySelector('.aviso--error')).not.toBeNull())
    expect(screen.getByRole('checkbox', { name: /Km recorridos/ })).toBeChecked()
    expect(guardar()).toBeEnabled()
  })
})

it('filtrarMeta solo admite números con dos decimales', () => {
  expect(filtrarMeta('12.5', '12.')).toBe('12.5')
  expect(filtrarMeta('12,5', '12,')).toBe('12,5')
  expect(filtrarMeta('12a', '12')).toBe('12')
  expect(filtrarMeta('-1', '')).toBe('')
  expect(filtrarMeta('1.234', '1.23')).toBe('1.23')
})
